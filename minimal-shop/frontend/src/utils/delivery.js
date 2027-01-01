import { formatPrice } from './format'

// Backend-ийн utils/deliveryFee.js-тэй ижил дүрэм (эцсийн дүнг сервер бодно —
// энд зөвхөн урьдчилан харуулна). Гэр ахуйн бараа сагсанд байж, барааны дүн
// босгоос бага бол хүргэлтийн төлбөр нэмэгдэнэ.
export const FEE_CATEGORIES = ['home']

function toAmount(value) {
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : 0
}

export function deliveryRules(shop) {
  return { fee: toAmount(shop?.homeDeliveryFee), threshold: toAmount(shop?.freeDeliveryThreshold) }
}

// items: сагсны мөрүүд ({ category }); goodsTotal: combo/тоо ширхгийн хямдралын дараах дүн.
export function computeDeliveryFee(items, goodsTotal, rules, method = 'standard') {
  if (method === 'pickup' || rules.fee <= 0) return 0
  if (!items.some((i) => FEE_CATEGORIES.includes(i.category))) return 0
  if (rules.threshold > 0 && goodsTotal >= rules.threshold) return 0
  return rules.fee
}

// Дэлгүүрийн ерөнхий амлалт (нүүр, footer): гэр ахуйн бараа босготой бол түүнийг нь
// хамт бичнэ, эс бөгөөс сагсан дээр төлбөр гарч ирэхэд хүн гайхна.
export function deliveryPromise(rules) {
  if (rules.fee <= 0) return 'Улаанбаатар хотод'
  return rules.threshold > 0 ? `Гэр ахуйн бараа ${formatPrice(rules.threshold)}-өөс` : `Гэр ахуйн бараанаас бусад`
}

// "20,000₮-өөс дээш захиалгад хүргэлт үнэгүй" — босгогүй бол хоосон.
export function freeDeliveryNote(rules) {
  return rules.threshold > 0 ? `${formatPrice(rules.threshold)}-өөс дээш захиалгад хүргэлт үнэгүй` : ''
}
