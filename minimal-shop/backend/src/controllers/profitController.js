import pool from '../config/db.js'

// Ашгийн тайлан: борлуулалт − (бараа тус бүрийн анх авсан үнэ × тоо).
// Захиалга өгөх үеийн өртөг (order_items.unit_cost) хадгалагддаг тул хожим
// өртгөө өөрчилсөн ч өмнөх ашиг өөрчлөгдөхгүй. Өртөг оруулахаас өмнөх
// захиалгад барааны одоогийн өртгийг ашиглана.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export async function getProfitReport(req, res) {
  const from = DATE_RE.test(req.query.from || '') ? req.query.from : null
  const to = DATE_RE.test(req.query.to || '') ? req.query.to : null

  // Огноог Улаанбаатарын цагаар тоолно (сервер UTC дээр ажилладаг).
  const where = ["o.status <> 'cancelled'"]
  const params = []
  if (from) {
    params.push(from)
    where.push(`o.created_at >= ($${params.length}::date)::timestamp AT TIME ZONE 'Asia/Ulaanbaatar'`)
  }
  if (to) {
    params.push(to)
    where.push(`o.created_at < ($${params.length}::date + 1)::timestamp AT TIME ZONE 'Asia/Ulaanbaatar'`)
  }
  const whereSql = where.join(' AND ')

  const [itemsResult, ordersResult] = await Promise.all([
    pool.query(
      `SELECT
         oi.product_id,
         MAX(oi.product_name) AS name,
         SUM(oi.quantity)::int AS qty,
         SUM(oi.price * oi.quantity)::float AS revenue,
         SUM(COALESCE(oi.unit_cost, p.cost_price) * oi.quantity)::float AS cost,
         SUM(CASE WHEN COALESCE(oi.unit_cost, p.cost_price) IS NULL THEN oi.quantity ELSE 0 END)::int AS missing_qty
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       LEFT JOIN products p ON p.id = oi.product_id
       WHERE ${whereSql}
       GROUP BY oi.product_id, CASE WHEN oi.product_id IS NULL THEN oi.product_name END
       ORDER BY revenue DESC`,
      params
    ),
    pool.query(
      `SELECT
         COUNT(*)::int AS order_count,
         COALESCE(SUM(o.discount + o.combo_discount + o.qty_discount), 0)::float AS discounts
       FROM orders o
       WHERE ${whereSql}`,
      params
    ),
  ])

  const products = itemsResult.rows.map((r) => {
    const cost = r.cost ?? 0
    return {
      productId: r.product_id,
      name: r.name,
      qty: r.qty,
      revenue: r.revenue,
      cost,
      missingQty: r.missing_qty,
      // Өртөг нь бүрэн мэдэгдэхгүй бол ашгийг харуулахгүй (буруу өндөр гарахаас сэргийлнэ).
      profit: r.missing_qty === 0 ? r.revenue - cost : null,
    }
  })

  const revenue = products.reduce((s, p) => s + p.revenue, 0)
  const cost = products.reduce((s, p) => s + p.cost, 0)
  const { order_count: orderCount, discounts } = ordersResult.rows[0]
  const netRevenue = revenue - discounts
  const missingProducts = products.filter((p) => p.missingQty > 0).length

  res.json({
    from,
    to,
    orderCount,
    revenue,
    discounts,
    netRevenue,
    cost,
    profit: netRevenue - cost,
    margin: netRevenue > 0 ? (netRevenue - cost) / netRevenue : 0,
    missingProducts,
    products,
  })
}
