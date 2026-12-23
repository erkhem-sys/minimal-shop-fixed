// Барааны болон combo хуудасны serverless функцүүдийн нийтлэг хэсэг.
// Нэр нь "_"-ээр эхэлдэг тул Vercel үүнийг тусдаа endpoint болгохгүй.

export const SITE_URL = 'https://www.minimalheregleeshop.com'
export const API_URL = process.env.VITE_API_URL || 'https://minimal-shop-fixed.onrender.com/api'
const API_ORIGIN = API_URL.replace(/\/api\/?$/, '')
export const DEFAULT_IMAGE = `${SITE_URL}/og-image.png`
// Render-ийн үнэгүй сервер унтаж байвал удаан сэрдэг — хүлээлгүй ерөнхий хуудсаа өгнө.
const API_TIMEOUT_MS = 4000

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export function absoluteImageUrl(image) {
  if (!image || image.startsWith('data:')) return DEFAULT_IMAGE
  if (/^https?:\/\//i.test(image)) return image
  return `${API_ORIGIN}${image.startsWith('/') ? '' : '/'}${image}`
}

export function shorten(text, max) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean
}

// API-аас JSON татна; алдаа эсвэл удаашрал гарвал null.
export async function fetchApi(path) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS)
  try {
    const res = await fetch(`${API_URL}${path}`, { signal: controller.signal })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

// <meta property="og:title" content="..."> гэх мэт tag-ийн content-ийг солино.
export function setMeta(html, attr, name, content) {
  const re = new RegExp(`(<meta\\s+${attr}="${name}"\\s+content=")[^"]*(")`, 'i')
  return html.replace(re, `$1${escapeHtml(content)}$2`)
}

// Гарчиг, тайлбар, зураг, canonical-ийг солино (Facebook/Messenger, Google-д).
export function applyPageMeta(html, { title, description, image, pageUrl, type }) {
  let out = html
  out = out.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(title)}</title>`)
  out = setMeta(out, 'name', 'description', description)
  out = out.replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/i, `$1${escapeHtml(pageUrl)}$2`)
  out = setMeta(out, 'property', 'og:type', type)
  out = setMeta(out, 'property', 'og:url', pageUrl)
  out = setMeta(out, 'property', 'og:title', title)
  out = setMeta(out, 'property', 'og:description', description)
  out = setMeta(out, 'property', 'og:image', image)
  out = setMeta(out, 'name', 'twitter:title', title)
  out = setMeta(out, 'name', 'twitter:description', description)
  out = setMeta(out, 'name', 'twitter:image', image)
  // Ерөнхий зургийн хэмжээ барааны зурагт таарахгүй тул хасна.
  out = out.replace(/\s*<meta\s+property="og:image:(width|height)"[^>]*>/gi, '')
  return out
}

export async function loadIndexHtml(req) {
  const host = req.headers['x-forwarded-host'] || req.headers.host
  const proto = req.headers['x-forwarded-proto'] || 'https'
  const indexRes = await fetch(`${proto}://${host}/index.html`)
  return indexRes.text()
}

export function sendHtml(res, body) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  // Vercel CDN дээр 5 минут cache хийнэ — бараа засахад удахгүй шинэчлэгдэнэ.
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400')
  res.status(200).send(body)
}
