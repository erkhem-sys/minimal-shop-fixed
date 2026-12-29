import pool from '../config/db.js'

// Дэлгүүрийн үндсэн мэдээлэл (нэр, утас, имэйл, Facebook, товч тайлбар).
// Admin → Тохиргоо хэсгээс солино; хараахан бөглөөгүй бол энд байгаа утга
// (эсвэл SHOP_* env) хэрэглэгдэнэ. Шинэ дэлгүүр гаргахдаа env-ээр өгөхөд хангалттай.
export const SHOP_DEFAULTS = {
  shopName: process.env.SHOP_NAME || 'Manuul Gear',
  shopPhone: process.env.SHOP_PHONE || '91901642',
  shopEmail: process.env.SHOP_EMAIL || 'manuulgear@gmail.com',
  shopFacebookUrl: process.env.SHOP_FACEBOOK_URL || 'https://facebook.com/minimalhergleeshop',
  shopDescription:
    process.env.SHOP_DESCRIPTION ||
    'Гэр, ажлын байран дахь өдөр тутмын хэрэгцээт зүйлсийг олж өгдөг жижиг дэлгүүр. Илүүц зүйлгүй — зөвхөн ашиглах л бараа.',
}

export const SHOP_KEYS = Object.keys(SHOP_DEFAULTS)

// Имэйл бүрт өгөгдлийн сан руу хандахгүйн тулд 1 минут санана.
const CACHE_MS = 60_000
let cached = null
let cachedAt = 0

export async function getShopInfo() {
  if (cached && Date.now() - cachedAt < CACHE_MS) return cached
  try {
    const result = await pool.query('SELECT key, value FROM settings WHERE key = ANY($1)', [SHOP_KEYS])
    const info = { ...SHOP_DEFAULTS }
    for (const row of result.rows) if (row.value) info[row.key] = row.value
    cached = info
    cachedAt = Date.now()
    return info
  } catch {
    return cached || { ...SHOP_DEFAULTS }
  }
}

// Admin тохиргоо хадгалсны дараа дуудна — шинэ утга шууд хэрэглэгдэнэ.
export function clearShopInfoCache() {
  cached = null
}

export function mailFrom(shop) {
  return process.env.RESEND_FROM_EMAIL || `${shop.shopName} <onboarding@resend.dev>`
}
