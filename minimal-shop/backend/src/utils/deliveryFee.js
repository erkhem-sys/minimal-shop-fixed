// Ихэнх бараа хүргэлт үнэгүй (үнэдээ шингээсэн). Харин хямд, гэр ахуйн
// барааны хувьд хүргэлтийн зардал барааны үнээс давчихдаг тул эдгээр
// ангиллын бараа сагсанд байвал хүргэлтийн төлбөр нэмнэ — барааны дүн
// босгоос давбал дахин үнэгүй болно. Хоёр утгыг админ тохиргооноос өөрчилнө
// (төлбөрийг 0 болгож хадгалвал энэ дүрэм бүрэн унтарна).
export const DELIVERY_DEFAULTS = {
  homeDeliveryFee: '7000',
  freeDeliveryThreshold: '20000',
}
export const DELIVERY_KEYS = Object.keys(DELIVERY_DEFAULTS)
export const FEE_CATEGORIES = ['home']

const MAX_AMOUNT = 10_000_000

// Админаас ирсэн утгыг цэвэр бүхэл тоо (string) болгоно; буруу бол null.
export function sanitizeAmount(value) {
  const digits = String(value ?? '').replace(/[\s,₮]/g, '')
  if (!/^\d{1,8}$/.test(digits)) return null
  const n = Number(digits)
  return n <= MAX_AMOUNT ? String(n) : null
}

function toAmount(value, fallback) {
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : Number(fallback)
}

export async function loadDeliveryRules(db) {
  const result = await db.query('SELECT key, value FROM settings WHERE key = ANY($1)', [DELIVERY_KEYS])
  const values = Object.fromEntries(result.rows.map((r) => [r.key, r.value]))
  return {
    fee: toAmount(values.homeDeliveryFee || DELIVERY_DEFAULTS.homeDeliveryFee, DELIVERY_DEFAULTS.homeDeliveryFee),
    threshold: toAmount(values.freeDeliveryThreshold || DELIVERY_DEFAULTS.freeDeliveryThreshold, DELIVERY_DEFAULTS.freeDeliveryThreshold),
  }
}

// categories: сагсан дахь барааны ангиллууд; goodsTotal: combo/тоо ширхгийн
// хямдралын дараах барааны дүн (промо кодоос өмнө).
export function computeDeliveryFee({ categories, goodsTotal, method, rules }) {
  if (method === 'pickup' || !rules || rules.fee <= 0) return 0
  if (!categories.some((c) => FEE_CATEGORIES.includes(c))) return 0
  if (rules.threshold > 0 && goodsTotal >= rules.threshold) return 0
  return rules.fee
}
