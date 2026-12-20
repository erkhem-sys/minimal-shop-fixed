import { useEffect, useMemo, useState } from 'react'
import api from '../utils/api'
import { applyCombos, cartQuantities } from '../utils/combo'

// Идэвхтэй combo-уудыг нэг удаа татаж хуудас хооронд дахин ашиглана.
let cache = null
let pending = null

function loadCombos() {
  if (cache) return Promise.resolve(cache)
  if (!pending) {
    pending = api
      .get('/combos')
      .then(({ data }) => {
        cache = data.combos || []
        return cache
      })
      .catch(() => {
        pending = null
        return []
      })
  }
  return pending
}

export function useCombos() {
  const [combos, setCombos] = useState(cache || [])
  useEffect(() => {
    let alive = true
    loadCombos().then((list) => alive && setCombos(list))
    return () => {
      alive = false
    }
  }, [])
  return combos
}

// Сагсны бараануудад ногдох combo хямдрал (₮).
export function useComboDiscount(items) {
  const combos = useCombos()
  return useMemo(() => applyCombos(combos, cartQuantities(items)).discount, [combos, items])
}
