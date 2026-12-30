import { useEffect, useState } from 'react'
import api from '../utils/api'
import { SHOP_DEFAULTS } from '../config/shop'

// Дэлгүүрийн нэр, утас, лого, Messenger, дээд зурвас — бүх хуудсанд хэрэгтэй
// тул нэг удаа татаж бүх компонент дахин ашиглана.
// homeDeliveryFee/freeDeliveryThreshold: гэр ахуйн барааны хүргэлтийн төлбөр (utils/delivery.js).
const BASE = {
  ...SHOP_DEFAULTS,
  logoImage: '',
  messengerUrl: '',
  announcement: '',
  homeDeliveryFee: '7000',
  freeDeliveryThreshold: '20000',
}

let cache = null
let pending = null

function merge(data) {
  const info = { ...BASE }
  for (const key of Object.keys(BASE)) {
    if (typeof data?.[key] === 'string' && data[key]) info[key] = data[key]
  }
  return info
}

// force: admin тохиргоо хадгалсны дараа шинэ утгыг дахин татна.
export function loadShop(force = false) {
  if (cache && !force) return Promise.resolve(cache)
  if (!pending || force) {
    pending = api
      .get('/settings/logo')
      .then(({ data }) => {
        cache = merge(data)
        return cache
      })
      .catch(() => {
        pending = null
        return cache || BASE
      })
  }
  return pending
}

export function useShop() {
  const [shop, setShop] = useState(cache || BASE)
  useEffect(() => {
    let alive = true
    loadShop().then((info) => alive && setShop(info))
    return () => {
      alive = false
    }
  }, [])
  return shop
}
