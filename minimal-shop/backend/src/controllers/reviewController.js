import pool from '../config/db.js'
import { isNonEmptyString, sanitizeString } from '../utils/validation.js'

export async function getProductReviews(req, res) {
  const { productId } = req.params
  const result = await pool.query(
    `SELECT id, product_id, user_id, customer_name, rating, comment, created_at
     FROM reviews WHERE product_id = $1 ORDER BY created_at DESC`,
    [productId]
  )
  res.json({ reviews: result.rows })
}

export async function createReview(req, res) {
  const { productId } = req.params
  const ratingNum = Number(req.body.rating)

  if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
    return res.status(400).json({ message: 'Үнэлгээ 1-5 одтой байх ёстой.' })
  }

  const productCheck = await pool.query('SELECT id FROM products WHERE id = $1', [productId])
  if (productCheck.rows.length === 0) {
    return res.status(404).json({ message: 'Бараа олдсонгүй.' })
  }

  // Нэвтэрсэн бол акаунтын нэрийг ашиглана, зочин бол маягтад бичсэн нэрийг авна.
  const customerName = req.user?.name || sanitizeString(req.body.customerName, 120)
  if (!isNonEmptyString(customerName)) {
    return res.status(400).json({ message: 'Нэрээ оруулна уу.' })
  }

  const result = await pool.query(
    `INSERT INTO reviews (product_id, user_id, customer_name, rating, comment)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [productId, req.user?.id || null, customerName, ratingNum, sanitizeString(req.body.comment, 1000)]
  )

  res.status(201).json({ review: result.rows[0] })
}

export async function deleteReview(req, res) {
  const { id } = req.params
  const result = await pool.query('DELETE FROM reviews WHERE id = $1 RETURNING id', [id])

  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'Сэтгэгдэл олдсонгүй.' })
  }

  res.json({ message: 'Сэтгэгдэл устгагдлаа.', id: result.rows[0].id })
}

// Нүүр хуудасны "Хэрэглэгчдийн сэтгэгдэл" хэсэгт — сэтгэгдэл бичсэн, 4-5 одтой
// хамгийн сүүлийн үнэлгээнүүд (барааны нэртэй).
export async function getLatestReviews(req, res) {
  const limit = Math.min(Math.max(Number(req.query.limit) || 6, 1), 12)
  const result = await pool.query(
    `SELECT r.id, r.product_id, r.customer_name, r.rating, r.comment, r.created_at, p.name AS product_name
     FROM reviews r
     JOIN products p ON p.id = r.product_id
     WHERE r.rating >= 4 AND length(trim(r.comment)) >= 8
     ORDER BY r.created_at DESC
     LIMIT $1`,
    [limit]
  )
  res.json({ reviews: result.rows })
}
