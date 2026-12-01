import pool from '../config/db.js'

const SITE_URL = 'https://minimalheregleeshop.com'
const API_URL = process.env.PUBLIC_BASE_URL || 'https://minimal-shop-fixed.onrender.com'

// Бараа тус бүрийн зургийг жинхэнэ зурагны URL (Content-Type: image/*) хэлбэрээр
// гаргаж өгнө. Зураг нь base64 data URI хэлбэрээр Postgres-д хадгалагддаг тул
// Facebook/Instagram-ийн каталог feed шиг гадны үйлчилгээ зөвхөн жинхэнэ
// зурагны URL л уншиж чаддаг тул (base64 JSON биш) энэ endpoint шаардлагатай.
export async function serveProductImage(req, res) {
  const { id } = req.params
  const result = await pool.query('SELECT image FROM products WHERE id = $1', [id])

  const dataUri = result.rows[0]?.image
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUri || '')
  if (!match) {
    return res.status(404).end()
  }

  res.setHeader('Content-Type', match[1])
  res.setHeader('Cache-Control', 'public, max-age=86400')
  res.send(Buffer.from(match[2], 'base64'))
}

function csvEscape(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`
}

// Facebook/Instagram Commerce Manager-ийн "Data feed" (Scheduled feed) горимд
// зориулсан CSV. Тэд энэ URL-ийг тогтмол хугацаанд (жишээ нь өдөр бүр) өөрсдөө
// уншиж, каталогоо шинэчилдэг тул админ гараар юу ч хийх шаардлагагүй.
export async function serveFacebookFeed(req, res) {
  const result = await pool.query(
    'SELECT id, name, description, price, stock, image FROM products ORDER BY id'
  )

  const header = ['id', 'title', 'description', 'availability', 'condition', 'price', 'link', 'image_link', 'brand']
  const rows = result.rows.map((p) => [
    p.id,
    p.name,
    p.description || p.name,
    p.stock > 0 ? 'in stock' : 'out of stock',
    'new',
    `${Number(p.price).toFixed(2)} MNT`,
    `${SITE_URL}/products/${p.id}`,
    `${API_URL}/api/products/${p.id}/image`,
    'Manuul Gear',
  ])

  const csv = [header, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n')

  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Cache-Control', 'public, max-age=3600')
  res.send(csv)
}
