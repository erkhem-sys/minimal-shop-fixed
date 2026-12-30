import pool from '../config/db.js'
import { sanitizeString } from '../utils/validation.js'

// Ашгийн тайлан: борлуулалт − (бараа тус бүрийн анх авсан үнэ × тоо).
// Захиалга өгөх үеийн өртөг (order_items.unit_cost) хадгалагддаг тул хожим
// өртгөө өөрчилсөн ч өмнөх ашиг өөрчлөгдөхгүй. Өртөг оруулахаас өмнөх
// захиалгад барааны одоогийн өртгийг ашиглана.
//
// Сайтаас гадуур (Messenger, биечлэн г.м.) зарсныг админ "Ашиг" хуудаснаас
// гараар нэмнэ (manual_sales) — тайланд захиалгатай хамт тооцогдоно.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const MAX_MANUAL_QTY = 10000

function dateRange(query) {
  const from = DATE_RE.test(query.from || '') ? query.from : null
  const to = DATE_RE.test(query.to || '') ? query.to : null
  return { from, to }
}

// Огноог Улаанбаатарын цагаар тоолно (сервер UTC дээр ажилладаг).
function buildFilters({ from, to }) {
  const params = []
  const orderWhere = ["o.status <> 'cancelled'"]
  const manualWhere = ['TRUE']
  if (from) {
    params.push(from)
    orderWhere.push(`o.created_at >= ($${params.length}::date)::timestamp AT TIME ZONE 'Asia/Ulaanbaatar'`)
    manualWhere.push(`ms.sold_at >= $${params.length}::date`)
  }
  if (to) {
    params.push(to)
    orderWhere.push(`o.created_at < ($${params.length}::date + 1)::timestamp AT TIME ZONE 'Asia/Ulaanbaatar'`)
    manualWhere.push(`ms.sold_at <= $${params.length}::date`)
  }
  return { params, orderWhere: orderWhere.join(' AND '), manualWhere: manualWhere.join(' AND ') }
}

export async function getProfitReport(req, res) {
  const range = dateRange(req.query)
  const { params, orderWhere, manualWhere } = buildFilters(range)

  const [itemsResult, ordersResult, manualResult] = await Promise.all([
    pool.query(
      `WITH lines AS (
         SELECT oi.product_id, oi.product_name, oi.quantity, oi.price,
                COALESCE(oi.unit_cost, p.cost_price) AS unit_cost
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         LEFT JOIN products p ON p.id = oi.product_id
         WHERE ${orderWhere}
         UNION ALL
         SELECT ms.product_id, ms.product_name, ms.quantity, ms.unit_price,
                COALESCE(ms.unit_cost, p.cost_price)
         FROM manual_sales ms
         LEFT JOIN products p ON p.id = ms.product_id
         WHERE ${manualWhere}
       )
       SELECT
         product_id,
         MAX(product_name) AS name,
         SUM(quantity)::int AS qty,
         SUM(price * quantity)::float AS revenue,
         SUM(unit_cost * quantity)::float AS cost,
         SUM(CASE WHEN unit_cost IS NULL THEN quantity ELSE 0 END)::int AS missing_qty
       FROM lines
       GROUP BY product_id, CASE WHEN product_id IS NULL THEN product_name END
       ORDER BY revenue DESC`,
      params
    ),
    pool.query(
      `SELECT
         COUNT(*)::int AS order_count,
         COALESCE(SUM(o.discount + o.combo_discount + o.qty_discount), 0)::float AS discounts
       FROM orders o
       WHERE ${orderWhere}`,
      params
    ),
    pool.query(`SELECT COUNT(*)::int AS n FROM manual_sales ms WHERE ${manualWhere}`, params),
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
    ...range,
    orderCount,
    manualCount: manualResult.rows[0].n,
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

export async function getManualSales(req, res) {
  const range = dateRange(req.query)
  const { params, manualWhere } = buildFilters(range)
  const result = await pool.query(
    `SELECT ms.id, ms.product_id, ms.product_name, ms.quantity, ms.unit_price::float AS unit_price,
            ms.unit_cost::float AS unit_cost, to_char(ms.sold_at, 'YYYY-MM-DD') AS sold_at, ms.note, ms.stock_deducted
     FROM manual_sales ms
     WHERE ${manualWhere}
     ORDER BY ms.sold_at DESC, ms.id DESC`,
    params
  )
  res.json({ sales: result.rows })
}

function parseMoney(value, { required }) {
  if (value === '' || value === null || value === undefined) {
    return required ? { error: true } : { value: null }
  }
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0 || n > 1e10) return { error: true }
  return { value: n }
}

export async function createManualSale(req, res) {
  const body = req.body || {}
  const quantity = Number(body.quantity)
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_MANUAL_QTY) {
    return res.status(400).json({ message: 'Тоо ширхэг зөв бүхэл тоо байх ёстой.' })
  }
  const unitPrice = parseMoney(body.unit_price, { required: true })
  if (unitPrice.error) return res.status(400).json({ message: 'Зарсан үнэ зөв тоо байх ёстой.' })
  const unitCostInput = parseMoney(body.unit_cost, { required: false })
  if (unitCostInput.error) return res.status(400).json({ message: 'Анх авсан үнэ зөв тоо байх ёстой.' })

  // Огноо: өгөөгүй бол өнөөдөр (УБ цагаар); ирээдүйн огноо зөвшөөрөхгүй.
  let soldAt = null
  if (body.sold_at) {
    if (!DATE_RE.test(body.sold_at) || Number.isNaN(Date.parse(body.sold_at))) {
      return res.status(400).json({ message: 'Огноо буруу байна.' })
    }
    soldAt = body.sold_at
  }
  const note = sanitizeString(body.note, 200)
  const productId = body.product_id === '' || body.product_id == null ? null : Number(body.product_id)
  if (productId !== null && !Number.isInteger(productId)) {
    return res.status(400).json({ message: 'Бараа буруу байна.' })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    let productName = sanitizeString(body.product_name, 200)
    let unitCost = unitCostInput.value
    let stockDeducted = false

    if (productId !== null) {
      const { rows } = await client.query('SELECT id, name, stock, cost_price FROM products WHERE id = $1 FOR UPDATE', [productId])
      const product = rows[0]
      if (!product) throw Object.assign(new Error('Бараа олдсонгүй.'), { status: 400 })
      productName = product.name
      if (unitCost === null && product.cost_price !== null) unitCost = Number(product.cost_price)
      if (body.deduct_stock) {
        if (product.stock < quantity) {
          throw Object.assign(new Error(`"${product.name}" барааны үлдэгдэл хүрэлцэхгүй байна (${product.stock} ширхэг).`), { status: 400 })
        }
        await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [quantity, productId])
        stockDeducted = true
      }
    } else if (!productName) {
      throw Object.assign(new Error('Барааны нэрээ бичнэ үү.'), { status: 400 })
    }

    const { rows } = await client.query(
      `INSERT INTO manual_sales (product_id, product_name, quantity, unit_price, unit_cost, sold_at, note, stock_deducted)
       VALUES ($1, $2, $3, $4, $5, COALESCE($6::date, (NOW() AT TIME ZONE 'Asia/Ulaanbaatar')::date), $7, $8)
       RETURNING id, (sold_at > (NOW() AT TIME ZONE 'Asia/Ulaanbaatar')::date) AS in_future`,
      [productId, productName, quantity, unitPrice.value, unitCost, soldAt, note, stockDeducted]
    )
    if (rows[0].in_future) throw Object.assign(new Error('Ирээдүйн огноо сонгох боломжгүй.'), { status: 400 })

    await client.query('COMMIT')
    res.status(201).json({ id: rows[0].id })
  } catch (err) {
    await client.query('ROLLBACK')
    if (err.status) return res.status(err.status).json({ message: err.message })
    throw err
  } finally {
    client.release()
  }
}

export async function deleteManualSale(req, res) {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) return res.status(400).json({ message: 'Буруу хүсэлт.' })
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows } = await client.query('DELETE FROM manual_sales WHERE id = $1 RETURNING product_id, quantity, stock_deducted', [id])
    if (!rows[0]) {
      await client.query('ROLLBACK')
      return res.status(404).json({ message: 'Олдсонгүй.' })
    }
    // Үлдэгдлээс хассан байсан бол буцааж нэмнэ.
    if (rows[0].stock_deducted && rows[0].product_id) {
      await client.query('UPDATE products SET stock = stock + $1 WHERE id = $2', [rows[0].quantity, rows[0].product_id])
    }
    await client.query('COMMIT')
    res.json({ ok: true })
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}
