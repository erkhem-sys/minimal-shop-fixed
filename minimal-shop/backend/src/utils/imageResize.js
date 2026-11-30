import sharp from 'sharp'

// Утасны камерын зураг ихэвчлэн 3000-4000px өргөнтэй, хэдэн MB хэмжээтэй байдаг тул
// шахалгүйгээр base64 болгож Postgres-д хадгалахад бараа бүрийн жагсаалт хэт хүнд
// (700KB+ хариу) болж, ачаалахад удаан болгодог байсан. Тиймээс зураг бүрийг
// хадгалахын өмнө шаардлагатай хэмжээ хүртэл нь шахна.
export async function resizeImageDataUri(dataUri, { maxWidth, quality }) {
  const match = /^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/.exec(dataUri || '')
  if (!match) return dataUri || ''

  const inputBuffer = Buffer.from(match[1], 'base64')
  const outputBuffer = await sharp(inputBuffer)
    .rotate() // EXIF orientation-ийг зөв харуулна (утасны зураг ихэвчлэн эргэсэн metadata-той)
    .resize({ width: maxWidth, withoutEnlargement: true })
    .jpeg({ quality })
    .toBuffer()

  return `data:image/jpeg;base64,${outputBuffer.toString('base64')}`
}

// Дэлгэрэнгүй/hero/QR зурагт зориулсан хэмжээ. Энэ хувилбар нэг хуудсанд ганц л удаа
// ачаалагддаг (жагсаалтын адил барааны тоогоор үржигддэггүй) тул чанарыг арай өндөр
// байлгаж болно.
export function resizeDetailImage(dataUri) {
  return resizeImageDataUri(dataUri, { maxWidth: 1400, quality: 86 })
}

// Барааны жагсаалт (нүүр хуудас, "Бүх бараа") дээрх жижиг карт зурагт зориулсан hэмжээ —
// энэ нь нэг дор олон бараагаар үржигддэг тул өндөр чанар авахгүй, гэхдээ арай
// тодруулсан (өмнөх 360px/62%-аас арай дээшлүүлсэн).
export function resizeThumbImage(dataUri) {
  return resizeImageDataUri(dataUri, { maxWidth: 420, quality: 68 })
}
