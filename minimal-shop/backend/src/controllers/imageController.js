import pool from '../config/db.js'
import { sendDataUriImage } from '../utils/imageData.js'

// Барааны жагсаалтад харагдах жижигрүүлсэн зураг (thumb байхгүй бол үндсэн зураг).
export async function serveProductThumb(req, res) {
  const result = await pool.query(
    "SELECT COALESCE(NULLIF(image_thumb, ''), image) AS image FROM products WHERE id = $1",
    [req.params.id]
  )
  sendDataUriImage(req, res, result.rows[0]?.image)
}

// Барааны үндсэн зураг (Facebook feed-д мөн ашиглагдана).
export async function serveProductMainImage(req, res) {
  const result = await pool.query('SELECT image FROM products WHERE id = $1', [req.params.id])
  sendDataUriImage(req, res, result.rows[0]?.image)
}

// Барааны галерейн N дахь зураг (0-ээс эхэлнэ).
export async function serveProductGalleryImage(req, res) {
  const index = Number(req.params.index)
  if (!Number.isInteger(index) || index < 0) return res.status(404).end()
  // Postgres массив 1-ээс эхэлдэг.
  const result = await pool.query('SELECT images[$2] AS image FROM products WHERE id = $1', [
    req.params.id,
    index + 1,
  ])
  sendDataUriImage(req, res, result.rows[0]?.image)
}

// Тохиргооны зургууд. signatureImage-ийг ЗОРИУДААР оруулаагүй — гарын үсэг
// нийтэд нээлттэй байх ёсгүй.
const PUBLIC_SETTING_IMAGES = ['logoImage', 'heroImage', 'qrImage']

export async function serveSettingImage(req, res) {
  const { key } = req.params
  if (!PUBLIC_SETTING_IMAGES.includes(key)) return res.status(404).end()
  const result = await pool.query('SELECT value FROM settings WHERE key = $1', [key])
  sendDataUriImage(req, res, result.rows[0]?.value)
}

export async function serveHeroImage(req, res) {
  const index = Number(req.params.index)
  if (!Number.isInteger(index) || index < 0) return res.status(404).end()
  const result = await pool.query("SELECT value FROM settings WHERE key = 'heroImages'")
  let image
  try {
    const list = JSON.parse(result.rows[0]?.value || '[]')
    const item = list[index]
    image = typeof item === 'string' ? item : item?.image
  } catch {
    image = null
  }
  sendDataUriImage(req, res, image)
}
