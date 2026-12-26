import pool from '../config/db.js'
import {
  nexpressStatus,
  buildDropoff,
  quoteDelivery,
  createDelivery,
  getDeliveryStatus,
  NEXPRESS_LABELS,
} from '../utils/nexpress.js'

// Улаанбаатарын төв — "Холболт шалгах" үнэ тооцоход л ашиглана (хүргэлт үүсгэхгүй).
const TEST_DROPOFF = { lat: 47.9189, lng: 106.9176 }

function fail(res, err) {
  res.status(err.status || 500).json({ message: err.message || 'Nexpress алдаа.' })
}

async function loadOrder(client, id, lock = false) {
  const result = await client.query(`SELECT * FROM orders WHERE id = $1${lock ? ' FOR UPDATE' : ''}`, [id])
  const order = result.rows[0]
  if (!order) throw Object.assign(new Error('Захиалга олдсонгүй.'), { status: 404 })
  const items = await client.query('SELECT product_name, quantity FROM order_items WHERE order_id = $1 ORDER BY id', [id])
  return { order, items: items.rows }
}

// Nexpress-ийн төлөвийг захиалгад бичнэ. Жолооч авсан → "Хүргэгдэж байна",
// хүргэсэн → "Хүргэгдсэн". Цуцлагдсан/буцсан үед манай төлөвийг admin өөрөө шийднэ.
async function applyStatus(orderId, data) {
  const status = String(data.deliveryStatus || '')
  if (!NEXPRESS_LABELS[status]) return null
  const changedAt = data.changedAt && !Number.isNaN(Date.parse(data.changedAt)) ? data.changedAt : new Date().toISOString()
  const image = /^https:\/\//i.test(data.image || '') ? String(data.image).slice(0, 500) : ''
  const result = await pool.query(
    `UPDATE orders SET
       nexpress_status = $2,
       nexpress_image = CASE WHEN $3 <> '' THEN $3 ELSE nexpress_image END,
       nexpress_status_at = $4,
       status = CASE
         WHEN $2 = 'received' AND status IN ('pending', 'processing') THEN 'shipped'
         WHEN $2 = 'delivered' AND status <> 'cancelled' THEN 'delivered'
         ELSE status END
     WHERE id = $1
     RETURNING id, status, nexpress_order_id, nexpress_order_no, nexpress_status, nexpress_image, nexpress_status_at, nexpress_fee`,
    [orderId, status, image, changedAt]
  )
  return result.rows[0] || null
}

export function getNexpressInfo(req, res) {
  res.json(nexpressStatus())
}

export async function testNexpress(req, res) {
  try {
    const data = await quoteDelivery(TEST_DROPOFF)
    res.json({ ok: true, quote: data })
  } catch (err) {
    fail(res, err)
  }
}

export async function quoteOrder(req, res) {
  try {
    const { order, items } = await loadOrder(pool, Number(req.params.id))
    const { dropoff, approximate } = buildDropoff(order, items)
    const data = await quoteDelivery(dropoff)
    res.json({ quote: data, approximate, detail: dropoff.detail })
  } catch (err) {
    fail(res, err)
  }
}

// Бодит хүргэлт үүсгэнэ — admin баталгаажуулсны дараа л дуудагдана. Мөрийг
// түгжиж, нэг захиалгыг хоёр удаа илгээхээс сэргийлнэ.
export async function sendOrder(req, res) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { order, items } = await loadOrder(client, Number(req.params.id), true)
    if (order.nexpress_order_id) {
      throw Object.assign(new Error(`Энэ захиалга аль хэдийн Nexpress-д илгээгдсэн (${order.nexpress_order_no}).`), { status: 409 })
    }
    if (order.status === 'cancelled') throw Object.assign(new Error('Цуцлагдсан захиалгыг илгээхгүй.'), { status: 400 })
    const { dropoff } = buildDropoff(order, items)
    const data = await createDelivery(dropoff)
    if (!data.orderId) throw Object.assign(new Error('Nexpress захиалгын дугаар буцаасангүй.'), { status: 502 })
    const updated = await client.query(
      `UPDATE orders SET
         nexpress_order_id = $2, nexpress_order_no = $3, nexpress_status = $4,
         nexpress_fee = $5, nexpress_status_at = NOW(),
         status = CASE WHEN status = 'pending' THEN 'processing' ELSE status END
       WHERE id = $1
       RETURNING id, status, nexpress_order_id, nexpress_order_no, nexpress_status, nexpress_image, nexpress_status_at, nexpress_fee`,
      [order.id, Number(data.orderId), String(data.orderNo || '').slice(0, 60), String(data.deliveryStatus || 'pending'), Math.round(Number(data.total) || 0)]
    )
    await client.query('COMMIT')
    res.json({ order: updated.rows[0] })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    fail(res, err)
  } finally {
    client.release()
  }
}

export async function refreshOrder(req, res) {
  try {
    const result = await pool.query('SELECT id, nexpress_order_id FROM orders WHERE id = $1', [Number(req.params.id)])
    const row = result.rows[0]
    if (!row?.nexpress_order_id) return res.status(400).json({ message: 'Энэ захиалга Nexpress-д илгээгдээгүй.' })
    const data = await getDeliveryStatus(row.nexpress_order_id)
    const updated = await applyStatus(row.id, data)
    res.json({ order: updated })
  } catch (err) {
    fail(res, err)
  }
}

// Nexpress төлөв солигдоход энд POST хийнэ. Хүсэлтийг хэн ч явуулж болох тул
// body-д итгэхгүй — зөвхөн orderId-г аваад Nexpress-ээс төлөвийг дахин асууна.
export async function nexpressCallback(req, res) {
  const body = req.body || {}
  const nexpressId = Number(body.data?.orderId ?? body.orderId)
  if (!Number.isInteger(nexpressId) || nexpressId <= 0) return res.status(400).json({ success: false })
  try {
    const result = await pool.query('SELECT id FROM orders WHERE nexpress_order_id = $1', [nexpressId])
    const row = result.rows[0]
    if (!row) return res.status(404).json({ success: false })
    const data = await getDeliveryStatus(nexpressId)
    await applyStatus(row.id, data)
    res.json({ success: true })
  } catch (err) {
    console.error('Nexpress callback алдаа:', err.message)
    res.status(502).json({ success: false })
  }
}
