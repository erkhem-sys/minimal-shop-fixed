// Хэрэглэгчийн сүүлд үзсэн барааны ID-уудыг хөтөч дээр (localStorage) хадгална.
const KEY = 'recently-viewed'
const MAX = 12

export function getRecentlyViewed() {
  try {
    const ids = JSON.parse(window.localStorage.getItem(KEY) || '[]')
    return Array.isArray(ids) ? ids.filter((id) => Number.isInteger(id)) : []
  } catch {
    return []
  }
}

export function addRecentlyViewed(id) {
  const numericId = Number(id)
  if (!Number.isInteger(numericId)) return
  const ids = [numericId, ...getRecentlyViewed().filter((x) => x !== numericId)].slice(0, MAX)
  try {
    window.localStorage.setItem(KEY, JSON.stringify(ids))
  } catch {
    // localStorage хаалттай бол алгасна
  }
}
