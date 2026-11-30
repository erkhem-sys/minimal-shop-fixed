// Үнийг "28,000₮" хэлбэрээр форматлана.
export function formatPrice(value) {
  return `${Number(value).toLocaleString('mn-MN')}₮`
}

export function formatDate(dateStr) {
  const d = new Date(dateStr)
  return d.toLocaleDateString('mn-MN', { year: 'numeric', month: 'long', day: 'numeric' })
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
