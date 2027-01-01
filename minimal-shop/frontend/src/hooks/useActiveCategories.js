import { useEffect, useState } from 'react'
import api from '../utils/api'
import { CATEGORIES } from '../data/products'

// Бараатай ангиллууд л цэсэнд харагдана (хоосон ангилал руу хүн оруулахгүй).
// Нэг удаа татаж бүх газар дахин ашиглана; ачаалж байхад/алдаа гарвал хоосон
// (бүх ангиллыг түр харуулбал толгойн цэс дэлгэцээс хальдаг).
let cache = null
let pending = null

function load() {
  if (cache) return Promise.resolve(cache)
  if (!pending) {
    pending = api
      .get('/products')
      .then(({ data }) => {
        const used = new Set((data.products || []).map((p) => p.category))
        cache = CATEGORIES.filter((c) => used.has(c.id))
        if (cache.length === 0) cache = CATEGORIES
        return cache
      })
      .catch(() => {
        pending = null
        return []
      })
  }
  return pending
}

export function useActiveCategories() {
  const [cats, setCats] = useState(cache || [])
  useEffect(() => {
    let alive = true
    load().then((list) => alive && setCats(list))
    return () => {
      alive = false
    }
  }, [])
  return cats
}
