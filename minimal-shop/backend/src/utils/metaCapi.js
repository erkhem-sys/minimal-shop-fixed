import crypto from 'node:crypto'

// Meta Conversions API — захиалгыг серверээс шууд Facebook руу илгээнэ.
// iPhone (ITP), зар хаагч зэрэг нь браузерын Pixel-ийг ихэвчлэн хаадаг тул
// серверийн event нь зарыг худалдан авалт дээр зөв суралцуулахад тусална.
// Браузерын Pixel-тэй ижил event_id ("order-<id>") ашигладаг тул Meta хоёуланг
// нь нэг худалдан авалт гэж тоолно (давхардахгүй).
//
// Тохиргоо (Render env):
//   META_CAPI_TOKEN        — Events Manager → Settings → Conversions API → Generate access token
//   META_PIXEL_ID          — тухайн token-ий dataset/Pixel ID (анхдагч: Minimal Shop Website)
//   META_TEST_EVENT_CODE   — (заавал биш) Test events таб дээр шалгахад, дараа нь устгана
// META_CAPI_TOKEN тохируулаагүй бол юу ч илгээхгүй.

const GRAPH_VERSION = 'v21.0'
const DEFAULT_PIXEL_ID = '1368941812089935'
const SITE_URL = (process.env.SITE_URL || 'https://www.minimalheregleeshop.com').replace(/\/$/, '')

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex')
}

// Meta утсыг улсын кодтой, зөвхөн цифрээр шаарддаг: 99112233 -> 97699112233.
export function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return ''
  return digits.length === 8 ? `976${digits}` : digits
}

function cleanCookie(value) {
  const v = String(value || '').trim()
  // _fbp: fb.1.<ts>.<rand>, _fbc: fb.1.<ts>.<fbclid> — өөр хэлбэртэйг хаяна.
  return /^fb\.\d\.\d+\.[A-Za-z0-9_.-]{1,500}$/.test(v) ? v : ''
}

export function buildPurchaseEvent(order, items, ctx = {}) {
  const userData = {}
  const phone = normalizePhone(order.customer_phone)
  if (phone) userData.ph = [sha256(phone)]
  const email = String(order.customer_email || '').trim().toLowerCase()
  if (email) userData.em = [sha256(email)]
  if (ctx.visitorId) userData.external_id = [sha256(String(ctx.visitorId))]
  if (ctx.ip) userData.client_ip_address = ctx.ip
  if (ctx.userAgent) userData.client_user_agent = ctx.userAgent
  const fbp = cleanCookie(ctx.fbp)
  const fbc = cleanCookie(ctx.fbc)
  if (fbp) userData.fbp = fbp
  if (fbc) userData.fbc = fbc
  userData.country = [sha256('mn')]

  return {
    event_name: 'Purchase',
    event_time: Math.floor(Date.now() / 1000),
    event_id: `order-${order.id}`,
    action_source: 'website',
    event_source_url: `${SITE_URL}/checkout`,
    user_data: userData,
    custom_data: {
      currency: 'MNT',
      value: Number(order.total) || 0,
      content_type: 'product',
      content_ids: items.map((i) => String(i.product_id)),
      contents: items.map((i) => ({ id: String(i.product_id), quantity: Number(i.quantity), item_price: Number(i.price) })),
      num_items: items.reduce((n, i) => n + Number(i.quantity || 0), 0),
      order_id: String(order.id),
    },
  }
}

// Хариу буцаахад саад болохгүй — await хийлгүй дуудна, алдааг зөвхөн log-д бичнэ.
export async function sendPurchaseEvent(order, items, ctx) {
  const token = process.env.META_CAPI_TOKEN
  if (!token) return
  const pixelId = process.env.META_PIXEL_ID || DEFAULT_PIXEL_ID

  const body = { data: [buildPurchaseEvent(order, items, ctx)] }
  if (process.env.META_TEST_EVENT_CODE) body.test_event_code = process.env.META_TEST_EVENT_CODE

  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${pixelId}/events?access_token=${encodeURIComponent(token)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      }
    )
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      console.error(`Meta CAPI алдаа (захиалга #${order.id}): ${res.status} ${text.slice(0, 300)}`)
    }
  } catch (err) {
    console.error(`Meta CAPI илгээж чадсангүй (захиалга #${order.id}):`, err.message)
  }
}
