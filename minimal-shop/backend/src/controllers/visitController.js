import pool from '../config/db.js'
import { sanitizeString } from '../utils/validation.js'

// Хайлтын систем, preview хийдэг bot-уудыг зочдын тоонд оруулахгүй.
const BOT_PATTERN = /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse|pingdom|monitor/i
const DEVICES = new Set(['mobile', 'tablet', 'desktop'])

// Эх сурвалжийн нэрийг "facebook", "google", "zangia.mn" гэх мэт жижиг үсэгтэй
// богино түлхүүр болгоно — дур мэдэн оруулсан утга тайланг бохирдуулахгүйн тулд.
export function normalizeSource(value) {
  const cleaned = sanitizeString(value, 60)
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 40)
  return cleaned
}

export async function recordVisit(req, res) {
  if (BOT_PATTERN.test(req.get('user-agent') || '')) return res.status(204).end()

  const body = req.body || {}
  const source = normalizeSource(body.source) || 'direct'
  const device = DEVICES.has(body.device) ? body.device : ''

  await pool.query(
    `INSERT INTO visits (visitor_id, source, medium, campaign, referrer_host, landing_path, device)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      sanitizeString(body.visitorId, 40),
      source,
      normalizeSource(body.medium),
      sanitizeString(body.campaign, 100),
      sanitizeString(body.referrerHost, 120).toLowerCase(),
      sanitizeString(body.landingPath, 200),
      device,
    ]
  )
  res.status(204).end()
}

// Admin: хугацаанд хамаарах зочин, захиалгыг эх сурвалжаар нь бүлэглэнэ.
export async function getVisitReport(req, res) {
  const from = req.query.from ? new Date(req.query.from) : null
  const start = from && !Number.isNaN(from.getTime()) ? from : new Date(0)

  const [sources, orders, devices, pages, campaigns, totals] = await Promise.all([
    pool.query(
      `SELECT source, COUNT(*)::int AS visits, COUNT(DISTINCT NULLIF(visitor_id, ''))::int AS visitors
       FROM visits WHERE created_at >= $1 GROUP BY source`,
      [start]
    ),
    pool.query(
      `SELECT COALESCE(NULLIF(source, ''), 'unknown') AS source, COUNT(*)::int AS orders, COALESCE(SUM(total), 0) AS revenue
       FROM orders WHERE created_at >= $1 AND status <> 'cancelled' GROUP BY 1`,
      [start]
    ),
    pool.query(
      `SELECT COALESCE(NULLIF(device, ''), 'unknown') AS device, COUNT(*)::int AS visits
       FROM visits WHERE created_at >= $1 GROUP BY 1 ORDER BY visits DESC`,
      [start]
    ),
    pool.query(
      `SELECT landing_path AS path, COUNT(*)::int AS visits
       FROM visits WHERE created_at >= $1 AND landing_path <> '' GROUP BY 1 ORDER BY visits DESC LIMIT 8`,
      [start]
    ),
    pool.query(
      `SELECT v.campaign, v.visits, COALESCE(o.orders, 0)::int AS orders
       FROM (SELECT campaign, COUNT(*)::int AS visits FROM visits
             WHERE created_at >= $1 AND campaign <> '' GROUP BY campaign) v
       LEFT JOIN (SELECT campaign, COUNT(*) AS orders FROM orders
                  WHERE created_at >= $1 AND status <> 'cancelled' AND campaign <> '' GROUP BY campaign) o
         ON o.campaign = v.campaign
       ORDER BY v.visits DESC LIMIT 8`,
      [start]
    ),
    pool.query(
      `SELECT COUNT(*)::int AS visits, COUNT(DISTINCT NULLIF(visitor_id, ''))::int AS visitors
       FROM visits WHERE created_at >= $1`,
      [start]
    ),
  ])

  const bySource = new Map()
  for (const row of sources.rows) {
    bySource.set(row.source, { source: row.source, visits: row.visits, visitors: row.visitors, orders: 0, revenue: 0 })
  }
  for (const row of orders.rows) {
    const entry = bySource.get(row.source) || { source: row.source, visits: 0, visitors: 0, orders: 0, revenue: 0 }
    entry.orders = row.orders
    entry.revenue = Number(row.revenue)
    bySource.set(row.source, entry)
  }

  const sourceList = [...bySource.values()].sort((a, b) => b.visitors - a.visitors || b.orders - a.orders)
  const orderCount = sourceList.reduce((s, r) => s + r.orders, 0)
  const revenue = sourceList.reduce((s, r) => s + r.revenue, 0)

  res.json({
    totals: { ...totals.rows[0], orders: orderCount, revenue },
    sources: sourceList,
    devices: devices.rows,
    pages: pages.rows,
    campaigns: campaigns.rows,
  })
}

// --- Funnel: бараа үзсэн → сагсанд нэмсэн → захиалга эхлүүлсэн → захиалсан ---
// "messenger" нь шугаман шат биш: сайтаас Messenger товч дарж чатаар захиалахаар
// явсан хүн. Тэд сайтын захиалгад тоологддоггүй тул тусад нь харуулна.
const FUNNEL_EVENTS = new Set(['view_product', 'add_to_cart', 'begin_checkout', 'messenger'])

export async function recordFunnelEvent(req, res) {
  if (BOT_PATTERN.test(req.get('user-agent') || '')) return res.status(204).end()
  const body = req.body || {}
  if (!FUNNEL_EVENTS.has(body.event)) return res.status(400).json({ message: 'Буруу event.' })
  const visitorId = sanitizeString(body.visitorId, 40)
  if (!visitorId) return res.status(204).end()
  const productId = Number.isInteger(Number(body.productId)) && Number(body.productId) > 0 ? Number(body.productId) : null

  await pool.query('INSERT INTO funnel_events (visitor_id, event, product_id) VALUES ($1, $2, $3)', [
    visitorId,
    body.event,
    productId,
  ])
  res.status(204).end()
}

// Admin: шат бүрт хэдэн давхардаагүй хүн хүрснийг, мөн бараа тус бүрийн
// үзэлт/сагс/захиалгыг харуулна. Funnel-ийн мэдээлэл цуглуулж эхэлсэн өдрөөс
// өмнөх хугацааг тооцохгүй — эс бөгөөс зочид олон, үзэлт цөөн мэт буруу харагдана.
export async function getFunnelReport(req, res) {
  const from = req.query.from ? new Date(req.query.from) : null
  const requested = from && !Number.isNaN(from.getTime()) ? from : new Date(0)

  const first = await pool.query('SELECT MIN(created_at) AS first FROM funnel_events')
  const firstAt = first.rows[0].first
  if (!firstAt) return res.json({ since: null, steps: null, products: [] })
  const start = requested > firstAt ? requested : firstAt

  const [visitors, events, orders, products] = await Promise.all([
    // Хугацааны эхэнд орж ирээд дараа нь бараа үзсэн хүн ч "орсон" тоонд багтах
    // ёстой — эс бөгөөс "Бараа үзсэн" нь "Сайтад орсон"-оос их гарч болно.
    pool.query(
      `SELECT COUNT(DISTINCT visitor_id)::int AS n FROM (
         SELECT visitor_id FROM visits WHERE created_at >= $1 AND visitor_id <> ''
         UNION
         SELECT visitor_id FROM funnel_events WHERE created_at >= $1
       ) v`,
      [start]
    ),
    pool.query(
      `SELECT event, COUNT(DISTINCT visitor_id)::int AS n FROM funnel_events WHERE created_at >= $1 GROUP BY event`,
      [start]
    ),
    pool.query(
      `SELECT COUNT(*)::int AS n FROM orders WHERE created_at >= $1 AND status <> 'cancelled'`,
      [start]
    ),
    pool.query(
      `WITH ev AS (
         SELECT product_id,
                COUNT(DISTINCT visitor_id) FILTER (WHERE event = 'view_product')::int AS views,
                COUNT(DISTINCT visitor_id) FILTER (WHERE event = 'add_to_cart')::int AS carts,
                COUNT(DISTINCT visitor_id) FILTER (WHERE event = 'messenger')::int AS chats
         FROM funnel_events
         WHERE created_at >= $1 AND product_id IS NOT NULL
         GROUP BY product_id
       ),
       sold AS (
         SELECT oi.product_id, COUNT(DISTINCT o.id)::int AS orders
         FROM order_items oi JOIN orders o ON o.id = oi.order_id
         WHERE o.created_at >= $1 AND o.status <> 'cancelled'
         GROUP BY oi.product_id
       )
       SELECT p.id, p.name, COALESCE(ev.views, 0) AS views, COALESCE(ev.carts, 0) AS carts, COALESCE(ev.chats, 0) AS chats,
              COALESCE(sold.orders, 0) AS orders
       FROM ev
       FULL JOIN sold ON sold.product_id = ev.product_id
       JOIN products p ON p.id = COALESCE(ev.product_id, sold.product_id)
       ORDER BY views DESC, orders DESC
       LIMIT 10`,
      [start]
    ),
  ])

  const byEvent = Object.fromEntries(events.rows.map((r) => [r.event, r.n]))
  res.json({
    since: firstAt,
    steps: {
      visitors: visitors.rows[0].n,
      viewed: byEvent.view_product || 0,
      carted: byEvent.add_to_cart || 0,
      checkout: byEvent.begin_checkout || 0,
      ordered: orders.rows[0].n,
      messenger: byEvent.messenger || 0,
    },
    products: products.rows,
  })
}
