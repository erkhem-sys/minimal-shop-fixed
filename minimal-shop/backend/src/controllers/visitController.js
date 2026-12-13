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
