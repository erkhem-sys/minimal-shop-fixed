import { useEffect, useState } from 'react'
import api from '../utils/api'

// "Их зарагдсан" барааны ID-ууд — нэг удаа татаж бүх карт дахин ашиглана.
let cache = null
let pending = null

function load() {
  if (cache) return Promise.resolve(cache)
  if (!pending) {
    pending = api
      .get('/products/best-sellers')
      .then(({ data }) => {
        cache = new Set(data.ids || [])
        return cache
      })
      .catch(() => {
        pending = null
        return new Set()
      })
  }
  return pending
}

export function useBestSellers() {
  const [ids, setIds] = useState(cache || new Set())
  useEffect(() => {
    let alive = true
    load().then((set) => alive && setIds(set))
    return () => {
      alive = false
    }
  }, [])
  return ids
}
