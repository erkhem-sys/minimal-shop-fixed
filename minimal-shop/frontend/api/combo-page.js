// Vercel serverless function — /combo/:id руу rewrite хийгдэж ирнэ (vercel.json).
// Combo-гийн линкийг Facebook/Messenger-т хуваалцахад сайтын ерөнхий зургийн
// оронд багцын нэр, үнэ, хэмнэлт, барааны зураг харагдана.

import { SITE_URL, absoluteImageUrl, fetchApi, applyPageMeta, loadIndexHtml, sendHtml } from './_og.js'

const fmt = (n) => `${Math.round(Number(n)).toLocaleString('en-US')}₮`

export function injectCombo(html, combo, products, pageUrl) {
  const [a, b] = products
  const full = Number(a.price) + Number(b.price)
  const price = full - Number(combo.discount)
  const title = `${a.name} + ${b.name} — ${fmt(price)} (${fmt(combo.discount)} хэмнэнэ) | Manuul Gear`
  const description = `Хамт авбал ${fmt(full)} биш ${fmt(price)}. Хүргэлт үнэгүй, бараагаа шалгаад төлнө.`
  const image = absoluteImageUrl(a.image)

  const out = applyPageMeta(html, { title, description, image, pageUrl, type: 'product' })
  // Хоёр дахь барааны зургийг нэмэлт og:image болгоно (зарим апп хоёуланг харуулдаг).
  const second = b.image ? `\n    <meta property="og:image" content="${absoluteImageUrl(b.image).replace(/"/g, '&quot;')}" />` : ''
  return out.replace(/\s*<\/head>/i, `${second}\n  </head>`)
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

  let body = html
  if (/^\d+$/.test(id)) {
    const combo = (await fetchApi('/combos'))?.combos?.find((c) => String(c.id) === id)
    if (combo) {
      // Combo жагсаалтад жижиг (thumb) зураг ирдэг тул бүтэн зургийг барааны endpoint-оос авна.
      const full = await Promise.all(
        [combo.product_a, combo.product_b].map(async (p) => (await fetchApi(`/products/${p.id}`))?.product || p)
      )
      body = injectCombo(html, combo, full, `${SITE_URL}/combo/${id}`)
    }
  }
  sendHtml(res, body)
}
