import pool from '../config/db.js'
import { isNonEmptyString, sanitizeString } from '../utils/validation.js'
import { resizeImageDataUri } from '../utils/imageResize.js'
import { sendDataUriImage } from '../utils/imageData.js'

// Сэтгэгдэлд хавсаргах зураг: дээд тал нь 3, нэг бүр нь (base64) ~4MB хүртэл.
// Хөтөч аль хэдийн жижигрүүлж илгээдэг ч серверт дахин 1200px JPEG болгож шахна —
// энэ нь зураг жинхэнэ эсэхийг ч шалгана (sharp уншиж чадахгүй бол татгалзана).
const MAX_REVIEW_IMAGES = 3
const MAX_IMAGE_CHARS = 4 * 1024 * 1024
const REVIEW_IMAGE_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/

// Нийтэд буцаах хариунд зургийг өөрийг нь биш, cache хийгдэх URL-ийг нь өгнө.
function withImageUrls(row) {
  const { image_count: count, ...rest } = row
  return {
    ...rest,
    images: Array.from({ length: count || 0 }, (_, i) => `/api/reviews/${row.id}/images/${i}?v=1`),
  }
}

export async function getProductReviews(req, res) {
  const { productId } = req.params
  const result = await pool.query(
    `SELECT id, product_id, user_id, customer_name, rating, comment, created_at,
            jsonb_array_length(images)::int AS image_count
     FROM reviews WHERE product_id = $1 ORDER BY created_at DESC`,
    [productId]
  )
  res.json({ reviews: result.rows.map(withImageUrls) })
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

  const rawImages = Array.isArray(req.body.images) ? req.body.images : []
  if (rawImages.length > MAX_REVIEW_IMAGES) {
    return res.status(400).json({ message: `Дээд тал нь ${MAX_REVIEW_IMAGES} зураг хавсаргана.` })
  }
  const images = []
  for (const raw of rawImages) {
    if (typeof raw !== 'string' || raw.length > MAX_IMAGE_CHARS || !REVIEW_IMAGE_RE.test(raw)) {
      return res.status(400).json({ message: 'Зураг буруу эсвэл хэт том байна (JPEG, PNG, WEBP).' })
    }
    try {
      images.push(await resizeImageDataUri(raw, { maxWidth: 1200, quality: 80 }))
    } catch {
      return res.status(400).json({ message: 'Зургийг уншиж чадсангүй. Өөр зураг сонгоно уу.' })
    }
  }

  const result = await pool.query(
    `INSERT INTO reviews (product_id, user_id, customer_name, rating, comment, images)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)
     RETURNING id, product_id, user_id, customer_name, rating, comment, created_at,
               jsonb_array_length(images)::int AS image_count`,
    [productId, req.user?.id || null, customerName, ratingNum, sanitizeString(req.body.comment, 1000), JSON.stringify(images)]
  )

  res.status(201).json({ review: withImageUrls(result.rows[0]) })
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
    `SELECT r.id, r.product_id, r.customer_name, r.rating, r.comment, r.created_at, p.name AS product_name,
            jsonb_array_length(r.images)::int AS image_count
     FROM reviews r
     JOIN products p ON p.id = r.product_id
     WHERE r.rating >= 4 AND length(trim(r.comment)) >= 8
     ORDER BY r.created_at DESC
     LIMIT $1`,
    [limit]
  )
  res.json({ reviews: result.rows.map(withImageUrls) })
}

// Сэтгэгдлийн N дахь зураг (0-ээс эхэлнэ). Зураг засагддаггүй тул удаан cache-тэй.
export async function serveReviewImage(req, res) {
  const index = Number(req.params.index)
  if (!Number.isInteger(index) || index < 0 || index >= MAX_REVIEW_IMAGES) return res.status(404).end()
  const result = await pool.query('SELECT images->>$2::int AS image FROM reviews WHERE id = $1', [
    req.params.id,
    index,
  ])
  sendDataUriImage(req, res, result.rows[0]?.image)
}
