// Утасны камерын зураг хэдэн MB байдаг — илгээхээс өмнө хөтөч дээр нь
// жижигрүүлж JPEG болгоно (хурдан илгээгдэж, серверийн хязгаарт багтана).
export async function compressImageFile(file, { maxSize = 1400, quality = 0.82 } = {}) {
  if (!file || !file.type.startsWith('image/')) throw new Error('not-image')

  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = reject
      el.src = url
    })
    const scale = Math.min(1, maxSize / Math.max(img.naturalWidth, img.naturalHeight))
    const width = Math.max(1, Math.round(img.naturalWidth * scale))
    const height = Math.max(1, Math.round(img.naturalHeight * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    // PNG-ийн тунгалаг хэсэг JPEG дээр хар болохгүйн тулд цагаан дэвсгэр.
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(img, 0, 0, width, height)
    return canvas.toDataURL('image/jpeg', quality)
  } finally {
    URL.revokeObjectURL(url)
  }
}
