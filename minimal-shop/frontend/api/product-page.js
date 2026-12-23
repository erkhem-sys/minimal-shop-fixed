// Vercel serverless function — /products/:id руу rewrite хийгдэж ирнэ (vercel.json).
//
// Сайт нь React SPA тул Facebook/Messenger, Google-ийн robot JavaScript
// ажиллуулалгүй index.html-ийн ерөнхий meta tag-уудыг л хардаг. Иймд барааны
// хуудсанд тухайн барааны нэр, тайлбар, зураг, үнийг index.html-д шууд оруулж
// өгнө. Хэрэглэгчид ялгаагүй — React ачаалагдаад ердийнхөөрөө ажиллана.

import { SITE_URL, absoluteImageUrl, shorten, fetchApi, applyPageMeta, loadIndexHtml, sendHtml } from './_og.js'

export function injectProduct(html, product, pageUrl) {
  const price = Math.round(Number(product.price))
  const title = `${product.name} — ${price.toLocaleString('en-US')}₮ | Manuul Gear`
  const description = shorten(product.description, 160) || 'Manuul Gear онлайн дэлгүүр'
  const image = absoluteImageUrl(product.image)

  const out = applyPageMeta(html, { title, description, image, pageUrl, type: 'product' })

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

  let html
  try {
    html = await loadIndexHtml(req)
  } catch {
    res.status(502).send('Хуудас ачаалахад алдаа гарлаа.')
    return
  }

  const product = /^\d+$/.test(id) ? (await fetchApi(`/products/${id}`))?.product || null : null
  sendHtml(res, product ? injectProduct(html, product, `${SITE_URL}/products/${id}`) : html)
}
