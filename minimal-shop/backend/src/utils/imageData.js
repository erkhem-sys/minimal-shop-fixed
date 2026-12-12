import crypto from 'crypto'

// Зургууд DB-д base64 data URI хэлбэрээр хадгалагддаг. Тэдгээрийг JSON дотор
// шууд дамжуулбал хариу маш том болж, хөтөч cache хийж чадахгүй. Иймд нийтэд
// нээлттэй хариунд зургийг хувилбарын тэмдэгтэй (?v=hash) жижиг URL болгож,
// тухайн URL-аас бодит зургийг урт хугацааны cache-тэйгээр өгнө.

const DATA_URI_RE = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s

export function isDataUri(value) {
  return typeof value === 'string' && value.startsWith('data:image/')
}

// Зургийн агуулга өөрчлөгдвөл hash өөрчлөгдөж, хөтөч шинэ зургийг татна.
export function imageVersion(value) {
  return crypto.createHash('md5').update(value).digest('hex').slice(0, 10)
}

// data URI бол "/api/...?v=hash" болгоно; бусад (хуучин /uploads зам, бүрэн URL,
// хоосон) утгыг өөрчлөхгүй.
export function toImageUrl(path, value) {
  if (!isDataUri(value)) return value
  return `${path}?v=${imageVersion(value)}`
}

export function sendDataUriImage(req, res, value) {
  const match = DATA_URI_RE.exec(value || '')
  if (!match) {
    return res.status(404).end()
  }
  res.setHeader('Content-Type', match[1])
  // Хувилбартай (?v=) хүсэлтийн агуулга хэзээ ч өөрчлөгдөхгүй тул нэг жил
  // cache хийж болно. Хувилбаргүй бол (жишээ нь Facebook feed) 1 өдөр.
  res.setHeader(
    'Cache-Control',
    req.query.v ? 'public, max-age=31536000, immutable' : 'public, max-age=86400'
  )
  res.send(Buffer.from(match[2], 'base64'))
}
