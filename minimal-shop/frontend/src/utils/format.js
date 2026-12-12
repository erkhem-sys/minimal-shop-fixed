// Үнийг "28,000₮" хэлбэрээр форматлана.
export function formatPrice(value) {
  return `${Number(value).toLocaleString('mn-MN')}₮`
}

export function formatDate(dateStr) {
  const d = new Date(dateStr)
  return d.toLocaleDateString('mn-MN', { year: 'numeric', month: 'long', day: 'numeric' })
}

// Бараа хямдралтай бол хямдралын хувийг (жишээ нь 20), үгүй бол 0 буцаана.
export function getDiscountPercent(product) {
  const oldPrice = Number(product?.compare_at_price)
  const price = Number(product?.price)
  if (!oldPrice || !(oldPrice > price)) return 0
  return Math.round(((oldPrice - price) / oldPrice) * 100)
}

// Үлдэгдэл энэ тооноос бага буюу тэнцүү бол "Цөөн үлдсэн" тэмдэг харуулна
// (Admin самбарын "нөөц багассан" жагсаалттай ижил босго).
export const LOW_STOCK_LIMIT = 5

export function isLowStock(product) {
  const stock = Number(product?.stock)
  return stock > 0 && stock <= LOW_STOCK_LIMIT
}

const NEW_BADGE_DAYS = 7

// Бараа сүүлийн N хоногт нэмэгдсэн эсэхийг шалгана ("Шинэ" тэмдэг харуулахад ашиглана).
export function isNewProduct(createdDate) {
  if (!createdDate) return false
  const createdAt = new Date(createdDate).getTime()
  if (Number.isNaN(createdAt)) return false
  const ageMs = Date.now() - createdAt
  return ageMs >= 0 && ageMs <= NEW_BADGE_DAYS * 24 * 60 * 60 * 1000
}
