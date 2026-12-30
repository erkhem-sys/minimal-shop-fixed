import pool from '../config/db.js'
import { isNonEmptyString, isPositiveNumber, sanitizeString } from '../utils/validation.js'
import { isValidCategory, VALID_CATEGORIES } from '../utils/categories.js'
import { resizeThumbImage } from '../utils/imageResize.js'
import { toImageUrl } from '../utils/imageData.js'
import { handleRestock } from './stockAlertController.js'
import { normalizeTiers } from '../utils/pricing.js'

const MAX_PRODUCT_IMAGES = 6
// Зураг нь base64 data URI (жишээ нь data:image/jpeg;base64,...) хэлбэрээр
// хадгалагддаг тул sanitizeString-ийн 500 тэмдэгтийн хязгаар энд тохирохгүй —
// тайрвал зургийг эвдэнэ. Оронд нь зөвхөн санамсаргүй хэт том утгаас
// хамгаалах зорилготой өндөр дээвэр (~2MB зурагт хүрэлцэхүйц) ашиглана.
const MAX_IMAGE_VALUE_LENGTH = 3_000_000

function sanitizeImageValue(value) {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, MAX_IMAGE_VALUE_LENGTH)
}

// Барааны зургийн жагсаалтыг шалгаж цэвэрлэнэ. Массив биш бол null буцааж алдаа
// мэдэгдэнэ; хоосон утгуудыг хасаж, дээд тал нь MAX_PRODUCT_IMAGES ширхэгээр хязгаарлана.
function sanitizeImageList(value) {
  if (value === undefined) return []
  if (!Array.isArray(value)) return null
  const cleaned = value.map(sanitizeImageValue).filter(Boolean)
  return cleaned.slice(0, MAX_PRODUCT_IMAGES)
}

// Барааны жагсаалт (нүүр хуудас, бүх бараа хуудас) дээр ProductCard зөвхөн
// үндсэн зураг (image) болон нэмэлт зургийн ТОО-г л ("N зурагтай" тэмдэг)
// харуулдаг тул images массивын бодит base64 агуулгыг энд дамжуулах шаардлагагүй.
// Тэдгээрийг илгээвэл (бараа тус бүрт хэдэн зураг × ~100-300KB) хариу хэт том
// (~1.4MB+) болж, удаан ачаалагдах шалтгаан болдог байсан.
// Анх авсан үнэ (өртөг) — ашиг тооцоход. Хоосон бол null (оруулаагүй).
function parseCostPrice(value) {
  if (value === '' || value === null || value === undefined) return { value: null }
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) return { error: 'Анх авсан үнэ зөв тоо байх ёстой.' }
  return { value: n }
}

// Хямдралаас өмнөх үнэ (compare_at_price). Хоосон/0 бол хямдралгүй (null).
// Утга өгсөн бол худалдах үнээс их байх ёстой — эс бөгөөс зураастай үнэ
// худалдах үнээс бага/тэнцүү харагдаж утгагүй болно.
function parseCompareAtPrice(value, price) {
  if (value === '' || value === null || value === undefined || Number(value) === 0) {
    return { value: null }
  }
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) {
    return { error: 'Хуучин үнэ зөв тоо байх ёстой.' }
  }
  if (n <= Number(price)) {
    return { error: 'Хуучин үнэ одоогийн үнээс их байх ёстой.' }
  }
  return { value: n }
}

// Жагсаалтын хариунд зургийн base64 агуулгыг DB-ээс татахгүйгээр хувилбарын
// hash-ийг (imageVersion-тэй ижил: md5-ийн эхний 10 тэмдэгт) DB дотор нь бодно.
// Ингэснээр бараа бүрийн ~100KB+ зураг сүлжээгээр дамжихгүй, хариу хурдан болно.
const THUMB_EXPR = "COALESCE(NULLIF(p.image_thumb, ''), p.image)"
export const THUMB_COLUMNS = `
    CASE WHEN ${THUMB_EXPR} LIKE 'data:image/%' THEN NULL ELSE ${THUMB_EXPR} END AS image_raw,
    left(md5(${THUMB_EXPR}), 10) AS image_v,`

export function thumbUrl(row) {
  const { image_raw, image_v } = row
  const image = image_v === null ? null : image_raw ?? `/api/products/${row.id}/thumb?v=${image_v}`
  return { image, image_raw: undefined, image_v: undefined }
}

export async function getProducts(req, res) {
  const { category, search, sort, featured } = req.query

  let query = `SELECT p.id, p.name, p.description, p.price, p.compare_at_price, p.category, p.stock, p.created_date, p.video, p.is_featured, p.quantity_tiers,
    ${THUMB_COLUMNS}
    COALESCE(array_length(p.images, 1), 0) AS image_count,
    COALESCE(ROUND(AVG(r.rating), 1), 0)::float AS avg_rating,
    COUNT(r.id)::int AS review_count
    FROM products p
    LEFT JOIN reviews r ON r.product_id = p.id
    WHERE 1=1`
  const params = []

  if (category) {
    params.push(category)
    query += ` AND p.category = $${params.length}`
  }

  if (search) {
    params.push(`%${search}%`)
    query += ` AND (p.name ILIKE $${params.length} OR p.description ILIKE $${params.length})`
  }

  if (featured === 'true') {
    query += ' AND p.is_featured = true'
  }

  query += ' GROUP BY p.id'

  // Дууссан бараа үргэлж жагсаалтын төгсгөлд.
  query += ' ORDER BY (p.stock <= 0) ASC'
  if (sort === 'price-asc') {
    query += ', p.price ASC'
  } else if (sort === 'price-desc') {
    query += ', p.price DESC'
  } else {
    query += ', p.created_date DESC'
  }

  const result = await pool.query(query, params)
  const products = result.rows.map((p) => ({
    ...p,
    ...thumbUrl(p),
  }))
  res.json({ products })
}

// Сагсанд байгаа бараатай "хамт авдаг" бараа: өмнөх захиалгуудад хамт
// захиалагдсан бараа эхэнд, дараа нь ижил ангиллын, дараа нь онцлох/шинэ бараа.
// Сагсанд байгаа болон дууссан барааг оруулахгүй.
export async function getRecommendations(req, res) {
  const ids = String(req.query.ids || '')
    .split(',')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 50)
  const limit = Math.min(Math.max(Number(req.query.limit) || 3, 1), 8)

  const result = await pool.query(
    `WITH co AS (
       SELECT oi2.product_id, COUNT(DISTINCT oi2.order_id) AS score
       FROM order_items oi1
       JOIN order_items oi2 ON oi2.order_id = oi1.order_id AND oi2.product_id <> oi1.product_id
       JOIN orders o ON o.id = oi1.order_id AND o.status <> 'cancelled'
       WHERE oi1.product_id = ANY($1::int[])
       GROUP BY oi2.product_id
     )
     SELECT p.id, p.name, p.description, p.price, p.compare_at_price, p.category, p.stock, p.created_date, p.video, p.is_featured,
       ${THUMB_COLUMNS}
       COALESCE(array_length(p.images, 1), 0) AS image_count,
       COALESCE(ROUND(AVG(r.rating), 1), 0)::float AS avg_rating,
       COUNT(r.id)::int AS review_count
     FROM products p
     LEFT JOIN co ON co.product_id = p.id
     LEFT JOIN reviews r ON r.product_id = p.id
     WHERE p.stock > 0 AND NOT (p.id = ANY($1::int[]))
     GROUP BY p.id, co.score
     ORDER BY COALESCE(co.score, 0) DESC,
       (p.category IN (SELECT category FROM products WHERE id = ANY($1::int[]))) DESC,
       p.is_featured DESC, p.created_date DESC
     LIMIT $2`,
    [ids, limit]
  )
  const products = result.rows.map((p) => ({
    ...p,
    ...thumbUrl(p),
  }))
  res.json({ products })
}

// Нийтэд харагдах барааны хариунд base64 зургуудыг URL болгоно (хариу жижиг,
// зураг тус бүр хөтөчид cache хийгдэнэ). image_thumb нь зөвхөн жагсаалтад
// хэрэгтэй тул энд хасна.
function withImageUrls(product) {
  // Өртөг (cost_price) нь зөвхөн админд — олон нийтийн хариунд хэзээ ч орохгүй.
  // eslint-disable-next-line no-unused-vars
  const { image_thumb, cost_price, ...rest } = product
  const rawImages = product.images || []
  const images = rawImages.map((img, i) => toImageUrl(`/api/products/${product.id}/images/${i}`, img))
  // Үндсэн зураг ихэвчлэн галерейн эхний зурагтай ижил байдаг. Ижил URL өгвөл
  // frontend давхардлыг хасаж, хөтөч зургийг ганц удаа татна.
  const sameIndex = rawImages.indexOf(product.image)
  return {
    ...rest,
    image: sameIndex >= 0 ? images[sameIndex] : toImageUrl(`/api/products/${product.id}/image`, product.image),
    images,
  }
}

export async function getProductById(req, res) {
  const { id } = req.params
  const result = await pool.query(
    `SELECT p.*,
      COALESCE(ROUND(AVG(r.rating), 1), 0)::float AS avg_rating,
      COUNT(r.id)::int AS review_count
     FROM products p
     LEFT JOIN reviews r ON r.product_id = p.id
     WHERE p.id = $1
     GROUP BY p.id`,
    [id]
  )

  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'Бараа олдсонгүй.' })
  }

  // Админы засварын маягт (?raw=1) зургийн анхны өгөгдлийг авч, хадгалахдаа
  // буцааж илгээдэг тул түүнд URL биш жинхэнэ утгыг өгнө.
  const wantsRaw = req.query.raw === '1' && req.user?.role === 'admin'
  const product = result.rows[0]
  res.json({ product: wantsRaw ? product : withImageUrls(product) })
}

export async function createProduct(req, res) {
  const name = sanitizeString(req.body.name, 200)
  const description = sanitizeString(req.body.description, 2000)
  const { price, stock, category, image } = req.body

  if (!isNonEmptyString(name)) {
    return res.status(400).json({ message: 'Барааны нэрээ оруулна уу.' })
  }
  if (!isPositiveNumber(price)) {
    return res.status(400).json({ message: 'Үнэ зөв тоо байх ёстой.' })
  }
  if (!isPositiveNumber(stock)) {
    return res.status(400).json({ message: 'Үлдэгдэл зөв тоо байх ёстой.' })
  }
  if (!isValidCategory(category)) {
    return res.status(400).json({ message: `Ангилал зөв байх ёстой (${VALID_CATEGORIES.join(', ')}).` })
  }

  const images = sanitizeImageList(req.body.images)
  if (images === null) {
    return res.status(400).json({ message: 'Зургийн жагсаалт буруу байна.' })
  }
  const video = sanitizeString(req.body.video, 500)
  const isFeatured = Boolean(req.body.is_featured)
  const compareAt = parseCompareAtPrice(req.body.compare_at_price, price)
  if (compareAt.error) {
    return res.status(400).json({ message: compareAt.error })
  }
  const costPrice = parseCostPrice(req.body.cost_price)
  if (costPrice.error) {
    return res.status(400).json({ message: costPrice.error })
  }

  const cleanImage = sanitizeImageValue(image)
  const imageThumb = await resizeThumbImage(cleanImage)
  const tiers = normalizeTiers(req.body.quantity_tiers, price)

  const result = await pool.query(
    `INSERT INTO products (name, description, price, compare_at_price, image, image_thumb, images, video, category, stock, is_featured, quantity_tiers, cost_price)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
     RETURNING *`,
    [name, description, price, compareAt.value, cleanImage, imageThumb, images, video, sanitizeString(category, 60), stock, isFeatured, JSON.stringify(tiers), costPrice.value]
  )

  res.status(201).json({ product: result.rows[0] })
}

export async function updateProduct(req, res) {
  const { id } = req.params
  const existing = await pool.query('SELECT * FROM products WHERE id = $1', [id])

  if (existing.rows.length === 0) {
    return res.status(404).json({ message: 'Бараа олдсонгүй.' })
  }

  const current = existing.rows[0]
  const name = req.body.name !== undefined ? sanitizeString(req.body.name, 200) : current.name
  const description =
    req.body.description !== undefined ? sanitizeString(req.body.description, 2000) : current.description
  const price = req.body.price !== undefined ? req.body.price : current.price
  const stock = req.body.stock !== undefined ? req.body.stock : current.stock
  const category = req.body.category !== undefined ? sanitizeString(req.body.category, 60) : current.category
  const image = req.body.image !== undefined ? sanitizeImageValue(req.body.image) : current.image

  if (!isPositiveNumber(price) || !isPositiveNumber(stock)) {
    return res.status(400).json({ message: 'Үнэ, үлдэгдэл зөв тоо байх ёстой.' })
  }
  if (!isValidCategory(category)) {
    return res.status(400).json({ message: `Ангилал зөв байх ёстой (${VALID_CATEGORIES.join(', ')}).` })
  }

  let images = current.images
  if (req.body.images !== undefined) {
    images = sanitizeImageList(req.body.images)
    if (images === null) {
      return res.status(400).json({ message: 'Зургийн жагсаалт буруу байна.' })
    }
  }
  const video = req.body.video !== undefined ? sanitizeString(req.body.video, 500) : current.video
  const isFeatured = req.body.is_featured !== undefined ? Boolean(req.body.is_featured) : current.is_featured

  // compare_at_price илгээгээгүй ч үнэ өөрчлөгдсөн байж болох тул одоогийн
  // утгыг шинэ үнэтэй харьцуулж шалгана; хуучин үнэ шинэ үнээс бага/тэнцүү
  // болсон бол хямдралыг автоматаар арилгана.
  let compareAtPrice
  if (req.body.compare_at_price !== undefined) {
    const compareAt = parseCompareAtPrice(req.body.compare_at_price, price)
    if (compareAt.error) {
      return res.status(400).json({ message: compareAt.error })
    }
    compareAtPrice = compareAt.value
  } else {
    compareAtPrice =
      current.compare_at_price !== null && Number(current.compare_at_price) > Number(price)
        ? current.compare_at_price
        : null
  }

  let costPrice = current.cost_price
  if (req.body.cost_price !== undefined) {
    const parsed = parseCostPrice(req.body.cost_price)
    if (parsed.error) {
      return res.status(400).json({ message: parsed.error })
    }
    costPrice = parsed.value
  }

  // Зөвхөн үндсэн зураг өөрчлөгдсөн үед л дахин жижигрүүлж (шахаж) шинэ thumb үүсгэнэ —
  // өөрчлөгдөөгүй бол хуучин thumb-аа хэвээр үлдээнэ (дэмий ажил хийхгүйн тулд).
  const imageThumb =
    req.body.image !== undefined ? await resizeThumbImage(image) : current.image_thumb

  // Үнэ өөрчлөгдвөл хямд биш болсон шатлал автоматаар хасагдана.
  const tiers = normalizeTiers(
    req.body.quantity_tiers !== undefined ? req.body.quantity_tiers : current.quantity_tiers,
    price
  )

  const result = await pool.query(
    `UPDATE products SET name = $1, description = $2, price = $3, image = $4, image_thumb = $5, images = $6, video = $7,
       category = $8, stock = $9, is_featured = $10, compare_at_price = $11, quantity_tiers = $12, cost_price = $13
     WHERE id = $14 RETURNING *`,
    [name, description, price, image, imageThumb, images, video, category, stock, isFeatured, compareAtPrice, JSON.stringify(tiers), costPrice, id]
  )

  // Дууссан бараа дахин ирсэн бол хүлээж байсан хүмүүст мэдэгдэнэ (хариуг хүлээлгэхгүй).
  if (Number(current.stock) <= 0 && Number(stock) > 0) handleRestock(result.rows[0])

  res.json({ product: result.rows[0] })
}

export async function deleteProduct(req, res) {
  const { id } = req.params
  const result = await pool.query('DELETE FROM products WHERE id = $1 RETURNING id', [id])

  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'Бараа олдсонгүй.' })
  }

  res.json({ message: 'Бараа устгагдлаа.', id: result.rows[0].id })
}
