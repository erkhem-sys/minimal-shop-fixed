import pool from '../config/db.js'
import { getShopInfo } from '../utils/shopInfo.js'

const SITE_URL = (process.env.FRONTEND_URL || 'https://www.minimalheregleeshop.com').replace(/\/$/, '')
const API_URL = process.env.PUBLIC_BASE_URL || 'https://minimal-shop-fixed.onrender.com'

// Барааны зургийг feed-д /api/products/:id/image URL-аар өгнө
// (imageController.serveProductMainImage).
function csvEscape(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`
}

// Facebook/Instagram Commerce Manager-ийн "Data feed" (Scheduled feed) горимд
// зориулсан CSV. Тэд энэ URL-ийг тогтмол хугацаанд (жишээ нь өдөр бүр) өөрсдөө
// уншиж, каталогоо шинэчилдэг тул админ гараар юу ч хийх шаардлагагүй.
export async function serveFacebookFeed(req, res) {
  const shop = await getShopInfo()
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
    shop.shopName,
  ])

  const csv = [header, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n')

  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Cache-Control', 'public, max-age=3600')
  res.send(csv)
}
