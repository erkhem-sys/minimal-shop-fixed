import pool from '../config/db.js'
import { sanitizeString } from '../utils/validation.js'
import { sendAbandonedEmail } from '../utils/orderNotification.js'

// "Дутуу орхисон захиалга": захиалгын хуудсанд утсаа бичсэн боловч захиалгаа
// дуусгаагүй хүмүүс. Admin залгаж туслах боломжтой. Нэг зочинд нэг нээлттэй мөр
// байна (дахин бичихэд шинэчлэгдэнэ). Захиалга өгвөл автоматаар "захиалсан" болно.
// Хувийн мэдээлэл тул 30 хоногоос хуучныг устгана.
const KEEP_DAYS = 30
const MAX_ITEMS = 20

function cleanItems(raw) {
  if (!Array.isArray(raw)) return []
  return raw.slice(0, MAX_ITEMS).flatMap((i) => {
    const id = Number(i?.id)
    const quantity = Number(i?.quantity)
    if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(quantity) || quantity <= 0 || quantity > 999) return []
    return [{ id, name: sanitizeString(i.name, 120), quantity, price: Number(i.price) || 0 }]
  })
}

export async function saveAbandonedCheckout(req, res) {
  const body = req.body || {}
  const visitorId = sanitizeString(body.visitorId, 40)
  const phone = sanitizeString(body.phone, 30)
  const digits = phone.replace(/\D/g, '')
  if (!visitorId || digits.length < 8 || digits.length > 12) return res.status(204).end()

  const items = cleanItems(body.items)
  if (items.length === 0) return res.status(204).end()
  const total = Math.max(0, Math.round(Number(body.total) || 0))
  const name = sanitizeString(body.name, 120)

  // Сая захиалсан хүний хоцорч ирсэн хүсэлт шинэ "дутуу" мөр үүсгэхгүй.
  const recent = await pool.query(
    `SELECT 1 FROM orders
     WHERE created_at > NOW() - INTERVAL '15 minutes'
       AND (visitor_id = $1 OR regexp_replace(customer_phone, '\\D', '', 'g') = $2)
     LIMIT 1`,
    [visitorId, digits]
  )
  if (recent.rowCount > 0) return res.status(204).end()

  const updated = await pool.query(
    `UPDATE abandoned_checkouts
     SET phone = $2, name = $3, items = $4::jsonb, total = $5, updated_at = NOW()
     WHERE visitor_id = $1 AND order_id IS NULL
     RETURNING id`,
    [visitorId, phone, name, JSON.stringify(items), total]
  )
  if (updated.rowCount === 0) {
    await pool.query(
      `INSERT INTO abandoned_checkouts (visitor_id, phone, name, items, total)
       VALUES ($1, $2, $3, $4::jsonb, $5)`,
      [visitorId, phone, name, JSON.stringify(items), total]
    )
  }
  res.status(204).end()
}

// Утсаа бичээд 15 минутын турш захиалаагүй (6 цагаас хуучин биш) мөрүүдийг admin-д
// нэг имэйлээр мэдэгдэнэ. Эхлээд тэмдэглээд дараа нь илгээх тул давхар очихгүй.
export async function notifyStaleAbandoned() {
  const result = await pool.query(
    `UPDATE abandoned_checkouts SET notified_at = NOW()
     WHERE order_id IS NULL AND notified_at IS NULL
       AND updated_at < NOW() - INTERVAL '15 minutes'
       AND updated_at > NOW() - INTERVAL '6 hours'
     RETURNING id, phone, name, items, total, updated_at`
  )
  if (result.rowCount > 0) await sendAbandonedEmail(result.rows)
  return result.rowCount
}

// Захиалга амжилттай болоход дуудна — тухайн зочин эсвэл утасны нээлттэй мөрийг хаана.
export async function markCheckoutRecovered(orderId, visitorId, phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  await pool.query(
    `UPDATE abandoned_checkouts SET order_id = $1, updated_at = NOW()
     WHERE order_id IS NULL AND ((visitor_id = $2 AND $2 <> '') OR regexp_replace(phone, '\\D', '', 'g') = $3)`,
    [orderId, visitorId || '', digits]
  )
}

// Admin: захиалгаа дуусгаагүй хүмүүс (сүүлийн 30 хоног). Сүүлийн 20 минутад
// бичигдсэн нь одоо ч захиалж байж магадгүй тул "одоо захиалж байна" гэж тэмдэглэнэ.
export async function getAbandonedCheckouts(req, res) {
  await pool.query(`DELETE FROM abandoned_checkouts WHERE updated_at < NOW() - INTERVAL '${KEEP_DAYS} days'`)
  const result = await pool.query(
    `SELECT id, phone, name, items, total, created_at, updated_at, contacted_at,
            updated_at > NOW() - INTERVAL '20 minutes' AS active
     FROM abandoned_checkouts
     WHERE order_id IS NULL
     ORDER BY updated_at DESC
     LIMIT 200`
  )
  const recovered = await pool.query(
    `SELECT COUNT(*)::int AS n FROM abandoned_checkouts WHERE order_id IS NOT NULL`
  )
  res.json({ checkouts: result.rows, recovered: recovered.rows[0].n })
}

export async function markAbandonedContacted(req, res) {
  const contacted = req.body?.contacted !== false
  const result = await pool.query(
    `UPDATE abandoned_checkouts SET contacted_at = ${contacted ? 'NOW()' : 'NULL'} WHERE id = $1
     RETURNING id, contacted_at`,
    [req.params.id]
  )
  if (result.rowCount === 0) return res.status(404).json({ message: 'Олдсонгүй.' })
  res.json(result.rows[0])
}

export async function deleteAbandonedCheckout(req, res) {
  const result = await pool.query('DELETE FROM abandoned_checkouts WHERE id = $1 RETURNING id', [req.params.id])
  if (result.rowCount === 0) return res.status(404).json({ message: 'Олдсонгүй.' })
  res.json({ id: result.rows[0].id })
}
