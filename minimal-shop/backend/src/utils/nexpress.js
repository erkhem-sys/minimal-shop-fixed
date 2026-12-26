// Nexpress хүргэлтийн "Холболт" API (https://delivery.nexpress.mn/api/v1).
// NEXPRESS_VID тохируулаагүй бол идэвхгүй — ямар ч хүсэлт явуулахгүй.
// Nexpress зөвхөн зөвшөөрсөн IP-аас ирсэн хүсэлтийг хүлээн авдаг; бусад үед
// HTTP 200 + { success: false, message: 'NOT FOUND' } буцаадаг.

// NEXPRESS_API_URL зөвхөн локал туршилтад (хуурамч сервер) — production-д хоосон.
const BASE_URL = (process.env.NEXPRESS_API_URL || 'https://delivery.nexpress.mn/api/v1').replace(/\/$/, '') + '/connection'
const TIMEOUT_MS = 12000

// Хүргэх цэг газрын зургаар тэмдэглэгдээгүй үед дүүргийн ойролцоо төвийг
// явуулна; жолооч бүтэн хаягаар нь олдог (frontend LocationPicker-тэй ижил).
const DISTRICT_CENTERS = {
  'Баянгол': [47.9125, 106.865],
  'Баянзүрх': [47.92, 106.985],
  'Сонгинохайрхан': [47.925, 106.8],
  'Сүхбаатар': [47.928, 106.918],
  'Хан-Уул': [47.875, 106.9],
  'Чингэлтэй': [47.94, 106.905],
  'Налайх': [47.77, 107.255],
  'Багануур': [47.785, 108.37],
  'Багахангай': [47.33, 107.48],
}

// Nexpress-ийн deliveryStatus → монгол нэр (баримт бичгийн хүснэгтээс).
export const NEXPRESS_LABELS = {
  pending: 'Хүлээгдэж байна',
  received: 'Жолооч хүлээн авсан',
  delivered: 'Хүргэгдсэн',
  cancelled: 'Цуцлагдсан',
  delayed: 'Хойшилсон',
  refund: 'Хаягаар очсон',
}

function config() {
  const lat = Number(process.env.NEXPRESS_PICKUP_LAT)
  const lng = Number(process.env.NEXPRESS_PICKUP_LNG)
  return {
    vID: (process.env.NEXPRESS_VID || '').trim(),
    pickup:
      Number.isFinite(lat) && Number.isFinite(lng) && lat && lng
        ? { lat, lng, address: (process.env.NEXPRESS_PICKUP_ADDRESS || 'Агуулах').trim() }
        : null,
  }
}

export function nexpressStatus() {
  const { vID, pickup } = config()
  return { configured: Boolean(vID), pickupConfigured: Boolean(pickup) }
}

class NexpressError extends Error {
  constructor(message, status = 502) {
    super(message)
    this.status = status
  }
}

async function call(path, body) {
  const { vID } = config()
  if (!vID) throw new NexpressError('Nexpress холболт тохируулаагүй байна (NEXPRESS_VID).', 503)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  let json
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vID, ...body }),
      signal: controller.signal,
    })
    json = await res.json().catch(() => null)
  } catch (err) {
    throw new NexpressError(err.name === 'AbortError' ? 'Nexpress хариу өгсөнгүй (хугацаа хэтэрлээ).' : 'Nexpress-тэй холбогдож чадсангүй.')
  } finally {
    clearTimeout(timer)
  }
  if (!json || json.success !== true) {
    const msg = json?.message || 'Тодорхойгүй алдаа'
    // NOT FOUND нь ихэвчлэн манай серверийн IP зөвшөөрөгдөөгүйг илтгэнэ.
    const hint = /not found/i.test(msg) ? ' — Nexpress манай серверийн IP-г зөвшөөрөөгүй эсвэл vID буруу байж магадгүй.' : ''
    throw new NexpressError(`Nexpress: ${msg}${hint}`)
  }
  // Самбарын тест хариунд data давхар ороосон байсан тул хоёуланг нь дэмжинэ.
  const data = json.data?.data && json.data?.success !== undefined ? json.data.data : json.data
  return data || {}
}

// 8 оронтой Монгол дугаар (976 угтвартай бол хасна); буруу бол null.
export function normalizePhone(phone) {
  let digits = String(phone || '').replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('976')) digits = digits.slice(3)
  return digits.length === 8 ? digits : null
}

function dropoffPoint(order) {
  const lat = Number(order.customer_lat)
  const lng = Number(order.customer_lng)
  if (order.customer_lat != null && Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng, approximate: false }
  const district = String(order.customer_district || '').split(' ')[0]
  const center = DISTRICT_CENTERS[district]
  return center ? { lat: center[0], lng: center[1], approximate: true } : null
}

const money = (n) => `${Math.round(Number(n) || 0).toLocaleString('en-US')}₮`

// Жолоочид харагдах тайлбар: авах дүн, бараа (API-д тусдаа талбар байхгүй).
export function deliveryDetail(order, items) {
  const list = items.map((i) => `${i.product_name} ×${i.quantity}`).join(', ')
  const paid = order.is_paid ? 'ТӨЛБӨР ТӨЛӨГДСӨН' : `Авах дүн: ${money(order.total)}`
  const gift = order.gift_message ? ` | 🎁 БЭЛЭГ: "${order.gift_message}"` : ''
  const sender = order.gift_sender_phone ? ` | Бэлэг илгээгч: ${order.gift_sender_phone}` : ''
  return `${paid} | ${list}${gift}${sender}`.slice(0, 480)
}

// Захиалгыг Nexpress-д явуулахад бэлэн эсэхийг шалгаж, хүсэлтийн хэсгүүдийг бэлдэнэ.
export function buildDropoff(order, items) {
  if (order.delivery_method === 'pickup') throw new NexpressError('Өөрөө очиж авах захиалгыг хүргэлтэд явуулахгүй.', 400)
  if (String(order.customer_district || '').startsWith('Орон нутаг')) {
    throw new NexpressError('Орон нутгийн захиалгыг Nexpress-ээр явуулах боломжгүй.', 400)
  }
  const phone = normalizePhone(order.customer_phone)
  if (!phone) throw new NexpressError('Хүлээн авагчийн утас 8 оронтой биш байна.', 400)
  const point = dropoffPoint(order)
  if (!point) throw new NexpressError('Хүргэх байршлыг тодорхойлж чадсангүй (дүүрэг танигдсангүй).', 400)
  return {
    approximate: point.approximate,
    dropoff: {
      lat: point.lat,
      lng: point.lng,
      address: `${order.customer_district}, ${order.customer_address}`.slice(0, 300),
      detail: deliveryDetail(order, items),
      phone,
      name: String(order.customer_name || '').slice(0, 120),
    },
  }
}

function requirePickup() {
  const { pickup } = config()
  if (!pickup) throw new NexpressError('Бараа авах цэг тохируулаагүй байна (NEXPRESS_PICKUP_LAT/LNG).', 503)
  return pickup
}

export async function quoteDelivery(dropoff) {
  const pickup = requirePickup()
  return call('/quote', {
    pickup: { lat: pickup.lat, lng: pickup.lng },
    dropoff: { lat: dropoff.lat, lng: dropoff.lng },
  })
}

export async function createDelivery(dropoff) {
  const pickup = requirePickup()
  return call('/orders/create', {
    pickup: { lat: pickup.lat, lng: pickup.lng, address: pickup.address, detail: '' },
    dropoff,
  })
}

export async function getDeliveryStatus(nexpressOrderId) {
  return call('/orders/status', { orderId: Number(nexpressOrderId) })
}
