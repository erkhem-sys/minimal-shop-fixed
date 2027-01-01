import { useSyncExternalStore } from 'react'

// "Хадгалсан" бараа — бүртгүүлэхгүйгээр, зөвхөн энэ хөтөч дээр (localStorage) хадгална.
const KEY = 'wishlist'
const listeners = new Set()

function read() {
  try {
    const ids = JSON.parse(window.localStorage.getItem(KEY) || '[]')
    return Array.isArray(ids) ? ids.filter((id) => Number.isInteger(id)) : []
  } catch {
    return []
  }
}

let ids = read()

function update(next) {
  ids = next
  listeners.forEach((fn) => fn())
}

function subscribe(fn) {
  // Өөр таб дээр өөрчилсөн бол энд ч шинэчлэгдэнэ.
  const onStorage = (e) => e.key === KEY && update(read())
  listeners.add(fn)
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(fn)
    window.removeEventListener('storage', onStorage)
  }
}

export function toggleWishlist(id) {
  const next = ids.includes(id) ? ids.filter((x) => x !== id) : [id, ...ids]
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // localStorage хаалттай бол зөвхөн энэ удаагийн турш хадгалагдана
  }
  update(next)
}

export function useWishlist() {
  return useSyncExternalStore(subscribe, () => ids)
}
