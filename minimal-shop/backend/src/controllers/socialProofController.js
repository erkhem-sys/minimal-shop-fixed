import pool from '../config/db.js'

// "Хэдэн хүн үзсэн / захиалсан" — зөвхөн бодит тоо. Цөөн байхад харуулбал
// ("1 хүн үзсэн") эсрэгээрээ итгэл бууруулдаг тул босгоос доош бол null буцаана;
// бага тоо серверээс огт гарахгүй.
const MIN_VIEWERS = 5 // сүүлийн 7 хоногт үзсэн давхардаагүй хүн
const MIN_ORDERS = 3 // цуцлагдаагүй захиалга (бүх хугацаанд)
const BEST_SELLER_COUNT = 3
const CACHE_MS = 5 * 60 * 1000

export async function getProductSocialProof(req, res) {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) return res.status(404).json({ message: 'Бараа олдсонгүй.' })

  const [viewers, orders] = await Promise.all([
    pool.query(
      `SELECT COUNT(DISTINCT visitor_id)::int AS n FROM funnel_events
       WHERE event = 'view_product' AND product_id = $1 AND created_at >= NOW() - INTERVAL '7 days'`,
      [id]
    ),
    pool.query(
      `SELECT COUNT(DISTINCT o.id)::int AS n FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE oi.product_id = $1 AND o.status <> 'cancelled'`,
      [id]
    ),
  ])

  const v = viewers.rows[0].n
  const o = orders.rows[0].n
  res.set('Cache-Control', 'public, max-age=300')
  res.json({ viewers7d: v >= MIN_VIEWERS ? v : null, orders: o >= MIN_ORDERS ? o : null })
}

let bestSellerCache = { at: 0, ids: [] }

// Хамгийн олон удаа захиалагдсан (босго давсан) гурван бараа — "Их зарагдсан" тэмдэгт.
export async function getBestSellers(req, res) {
  if (Date.now() - bestSellerCache.at > CACHE_MS) {
    const result = await pool.query(
      `SELECT oi.product_id, COUNT(DISTINCT o.id)::int AS n
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.status <> 'cancelled' AND oi.product_id IS NOT NULL
       GROUP BY oi.product_id
       HAVING COUNT(DISTINCT o.id) >= $1
       ORDER BY n DESC, oi.product_id
       LIMIT $2`,
      [MIN_ORDERS, BEST_SELLER_COUNT]
    )
    bestSellerCache = { at: Date.now(), ids: result.rows.map((r) => r.product_id) }
  }
  res.set('Cache-Control', 'public, max-age=300')
  res.json({ ids: bestSellerCache.ids })
}
