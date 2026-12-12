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
    // mozjpeg нь ижил чанарт ~10-20% бага хэмжээтэй файл гаргадаг.
    .jpeg({ quality, mozjpeg: true })
    .toBuffer()

  return `data:image/jpeg;base64,${outputBuffer.toString('base64')}`
}

// Дэлгэрэнгүй/hero/QR зурагт зориулсан хэмжээ. Зургууд одоо JSON дотор биш тусдаа,
// cache хийгдэх URL-аар татагддаг тул том дэлгэц (retina) дээр тод харагдахаар
// өндөр нягтралтай хадгална.
export function resizeDetailImage(dataUri) {
  return resizeImageDataUri(dataUri, { maxWidth: 2000, quality: 88 })
}

// Барааны жагсаалт (нүүр хуудас, "Бүх бараа") дээрх карт зураг. Карт нь утсан дээр
// ~400px, retina дэлгэц 2x нягтралтай тул 800px хэрэгтэй — 420px/68% нь бүдэг
// харагдаж байсан. Зураг тусдаа cache-тэй, lazy ачаалагддаг тул хурдад нөлөө бага.
export const THUMB_VERSION = 2
export function resizeThumbImage(dataUri) {
  return resizeImageDataUri(dataUri, { maxWidth: 800, quality: 82 })
}
