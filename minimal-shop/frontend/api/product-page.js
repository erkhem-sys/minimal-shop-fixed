// Vercel serverless function — /products/:id руу rewrite хийгдэж ирнэ (vercel.json).
//
// Сайт нь React SPA тул Facebook/Messenger, Google-ийн robot JavaScript
// ажиллуулалгүй index.html-ийн ерөнхий meta tag-уудыг л хардаг. Иймд барааны
// хуудсанд тухайн барааны нэр, тайлбар, зураг, үнийг index.html-д шууд оруулж
// өгнө. Хэрэглэгчид ялгаагүй — React ачаалагдаад ердийнхөөрөө ажиллана.

const SITE_URL = 'https://www.minimalheregleeshop.com'
const API_URL = process.env.VITE_API_URL || 'https://minimal-shop-fixed.onrender.com/api'
const API_ORIGIN = API_URL.replace(/\/api\/?$/, '')
const DEFAULT_IMAGE = `${SITE_URL}/og-image.png`
// Render-ийн үнэгүй сервер унтаж байвал удаан сэрдэг — хүлээлгүй ерөнхий хуудсаа өгнө.
const API_TIMEOUT_MS = 4000

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function absoluteImageUrl(image) {
  if (!image || image.startsWith('data:')) return DEFAULT_IMAGE
  if (/^https?:\/\//i.test(image)) return image
  return `${API_ORIGIN}${image.startsWith('/') ? '' : '/'}${image}`
}

function shorten(text, max) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean
}

async function fetchProduct(id) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS)
  try {
    const res = await fetch(`${API_URL}/products/${id}`, { signal: controller.signal })
    if (!res.ok) return null
    const data = await res.json()
    return data.product || null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

// <meta property="og:title" content="..."> гэх мэт tag-ийн content-ийг солино.
function setMeta(html, attr, name, content) {
  const re = new RegExp(`(<meta\\s+${attr}="${name}"\\s+content=")[^"]*(")`, 'i')
  return html.replace(re, `$1${escapeHtml(content)}$2`)
}

function injectProduct(html, product, pageUrl) {
  const price = Math.round(Number(product.price))
  const title = `${product.name} — ${price.toLocaleString('en-US')}₮ | Manuul Gear`
  const description = shorten(product.description, 160) || 'Manuul Gear онлайн дэлгүүр'
  const image = absoluteImageUrl(product.image)

  let out = html
  out = out.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(title)}</title>`)
  out = setMeta(out, 'name', 'description', description)
  out = out.replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/i, `$1${escapeHtml(pageUrl)}$2`)
  out = setMeta(out, 'property', 'og:type', 'product')
  out = setMeta(out, 'property', 'og:url', pageUrl)
  out = setMeta(out, 'property', 'og:title', title)
  out = setMeta(out, 'property', 'og:description', description)
  out = setMeta(out, 'property', 'og:image', image)
  out = setMeta(out, 'name', 'twitter:title', title)
  out = setMeta(out, 'name', 'twitter:description', description)
  out = setMeta(out, 'name', 'twitter:image', image)
  // Ерөнхий зургийн хэмжээ барааны зурагт таарахгүй тул хасна.
  out = out.replace(/\s*<meta\s+property="og:image:(width|height)"[^>]*>/gi, '')

  // Google-д зориулсан бүтэцтэй өгөгдөл (Product schema).
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description,
    image: [image],
    brand: { '@type': 'Brand', name: 'Manuul Gear' },
    offers: {
      '@type': 'Offer',
      url: pageUrl,
      priceCurrency: 'MNT',
      price,
      availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  }
  if (product.review_count > 0) {
    jsonLd.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: product.avg_rating,
      reviewCount: product.review_count,
    }
  }
  const extraTags = `
    <meta property="product:price:amount" content="${price}" />
    <meta property="product:price:currency" content="MNT" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>
  </head>`
  return out.replace(/\s*<\/head>/i, extraTags)
}

export default async function handler(req, res) {
  const id = String(req.query.id || '')
  const host = req.headers['x-forwarded-host'] || req.headers.host
  const proto = req.headers['x-forwarded-proto'] || 'https'

  let html
  try {
    const indexRes = await fetch(`${proto}://${host}/index.html`)
    html = await indexRes.text()
  } catch {
    res.status(502).send('Хуудас ачаалахад алдаа гарлаа.')
    return
  }

  const product = /^\d+$/.test(id) ? await fetchProduct(id) : null
  const body = product ? injectProduct(html, product, `${SITE_URL}/products/${id}`) : html

  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  // Vercel CDN дээр 5 минут cache хийнэ — бараа засахад удахгүй шинэчлэгдэнэ.
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400')
  res.status(200).send(body)
}
