// Барааны хайлт: кирилл, латин бичиглэл ("mik", "blender", "taviur") болон нэг үсгийн
// алдааг ойлгоно. Бараа цөөн тул хөтөч дээр шууд шүүнэ.
const CYRILLIC = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', ө: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh',
  щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya',
}

export function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[а-яёөү]/g, (ch) => CYRILLIC[ch] ?? ch)
    .replace(/kh/g, 'h')
    .replace(/ph/g, 'f')
    .replace(/c(?!h)/g, 'k')
    // ө-г "u", ү-г "o" гэж бичих нь элбэг, y/i ч солигддог.
    .replace(/u/g, 'o')
    .replace(/y/g, 'i')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

// Хоёр үг нэгээс илүүгүй үсгээр (нэмэгдсэн, дутуу, солигдсон) зөрж байна уу.
function withinOneEdit(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)
}

function wordScore(token, words) {
  if (words.some((w) => w.startsWith(token))) return 3
  // Бүтэн үгээр хайхад товчилсон нэр ч олдоно: "микрофон" → "мик".
  if (token.length >= 3 && words.some((w) => w.includes(token) || (w.length >= 3 && token.startsWith(w)))) return 2
  if (
    token.length >= 4 &&
    words.some((w) => [token.length - 1, token.length, token.length + 1].some((n) => withinOneEdit(token, w.slice(0, n))))
  ) {
    return 1
  }
  return 0
}

// Бүх үг нь нэр, ангилал эсвэл тайлбарт таарсан барааг тохирох дарааллаар нь буцаана.
export function searchProducts(products, query, categoryName = () => '') {
  const tokens = normalize(query).split(' ').filter(Boolean)
  if (tokens.length === 0) return []
  return products
    .map((product) => {
      const nameWords = normalize(product.name).split(' ')
      const otherWords = normalize(`${categoryName(product.category)} ${product.description}`).split(' ')
      let score = 0
      for (const token of tokens) {
        const best = wordScore(token, nameWords) * 10 || (wordScore(token, otherWords) >= 2 ? 1 : 0)
        if (best === 0) return null
        score += best
      }
      return { product, score }
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.product)
}
