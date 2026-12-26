import pool from '../config/db.js'
import { sanitizeString } from '../utils/validation.js'
import { sendBulkInquiryEmail } from '../utils/orderNotification.js'

// Байгууллагын (олноор) захиалгын хүсэлт: шинэ жил, баяр ёслолоор ажилчдадаа
// бэлэг авах байгууллагууд тоо ширхэг, утсаа үлдээнэ. Admin залгаж үнээ тохирно.
// Хувийн мэдээлэл тул 180 хоногоос хуучныг устгана.
const KEEP_DAYS = 180
export const BULK_MIN_QTY = 5

export async function createBulkInquiry(req, res) {
  const body = req.body || {}
  const phone = sanitizeString(body.phone, 30)
  const digits = phone.replace(/\D/g, '')
  if (digits.length < 8 || digits.length > 12) {
    return res.status(400).json({ message: 'Утасны дугаараа зөв оруулна уу (8 оронтой).' })
  }
  const quantity = Number(body.quantity)
  if (!Number.isInteger(quantity) || quantity < BULK_MIN_QTY || quantity > 100000) {
    return res.status(400).json({ message: `Тоо ширхгээ оруулна уу (${BULK_MIN_QTY}-аас дээш).` })
  }

  // Бараа заавал биш — "хэд хэдэн бараа" гэж бичиж болно. Өгсөн бол нэрийг нь сангаас авна.
  let productId = null
  let productName = ''
  const pid = Number(body.productId)
  if (Number.isInteger(pid) && pid > 0) {
    const p = await pool.query('SELECT id, name FROM products WHERE id = $1', [pid])
    if (p.rowCount > 0) {
      productId = p.rows[0].id
      productName = p.rows[0].name
    }
  }

  const result = await pool.query(
    `INSERT INTO bulk_inquiries (company, name, phone, product_id, product_name, quantity, note)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      sanitizeString(body.company, 160),
      sanitizeString(body.name, 120),
      phone,
      productId,
      productName,
      quantity,
      sanitizeString(body.note, 1000),
    ]
  )
  sendBulkInquiryEmail(result.rows[0])
  res.status(201).json({ id: result.rows[0].id })
}

export async function getBulkInquiries(req, res) {
  await pool.query(`DELETE FROM bulk_inquiries WHERE created_at < NOW() - INTERVAL '${KEEP_DAYS} days'`)
  const result = await pool.query(
    `SELECT b.*, p.price AS product_price, p.stock AS product_stock
     FROM bulk_inquiries b
     LEFT JOIN products p ON p.id = b.product_id
     ORDER BY b.created_at DESC
     LIMIT 300`
  )
  res.json({ inquiries: result.rows })
}

export async function markBulkContacted(req, res) {
  const contacted = req.body?.contacted !== false
  const result = await pool.query(
    `UPDATE bulk_inquiries SET contacted_at = ${contacted ? 'NOW()' : 'NULL'} WHERE id = $1
     RETURNING id, contacted_at`,
    [req.params.id]
  )
  if (result.rowCount === 0) return res.status(404).json({ message: 'Олдсонгүй.' })
  res.json(result.rows[0])
}

export async function deleteBulkInquiry(req, res) {
  const result = await pool.query('DELETE FROM bulk_inquiries WHERE id = $1 RETURNING id', [req.params.id])
  if (result.rowCount === 0) return res.status(404).json({ message: 'Олдсонгүй.' })
  res.json({ id: result.rows[0].id })
}
