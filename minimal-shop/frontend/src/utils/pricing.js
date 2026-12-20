// Сагсны хямдрал: combo (хоёр бараа хамт) ба тоо ширхгийн урамшуулал
// ("2 ширхэг — 110,000₮"). backend/src/utils/pricing.js-тэй ИЖИЛ логик —
// сагсанд харуулах дүн ба серверт бодох дүн таарах ёстой. Энд зөвхөн харуулна; эцсийн дүнг сервер бодно.
import { applyCombos } from './combo'

export const MAX_TIERS = 4
const MAX_TIER_QTY = 50

// Admin-ын оруулсан шатлалыг цэвэрлэнэ: { qty: 2..50, price: тэр тооны НИЙТ үнэ }.
// Нэгж үнээр авснаас хямд биш шатлал утгагүй тул хасна.
export function normalizeTiers(raw, unitPrice) {
  if (!Array.isArray(raw)) return []
  const unit = Number(unitPrice)
  const seen = new Set()
  return raw
    .map((t) => ({ qty: Math.round(Number(t?.qty)), price: Math.round(Number(t?.price)) }))
    .filter((t) => Number.isInteger(t.qty) && t.qty >= 2 && t.qty <= MAX_TIER_QTY)
    .filter((t) => Number.isFinite(t.price) && t.price > 0 && t.price < t.qty * unit)
    .filter((t) => (seen.has(t.qty) ? false : seen.add(t.qty)))
    .sort((a, b) => a.qty - b.qty)
    .slice(0, MAX_TIERS)
}

// qty ширхгийг нэгж үнэ болон шатлалуудын хослолоор хамгийн хямдаар авах үнэ.
export function bestCost(unitPrice, qty, tiers) {
  const unit = Number(unitPrice)
  if (!tiers?.length || qty <= 0) return qty * unit
  const cost = [0]
  for (let n = 1; n <= qty; n++) {
    let best = cost[n - 1] + unit
    for (const t of tiers) {
      if (t.qty <= n) best = Math.min(best, cost[n - t.qty] + Number(t.price))
    }
    cost[n] = best
  }
  return cost[qty]
}

function tierDiscount(lines, quantities) {
  let total = 0
  for (const line of lines) {
    const q = quantities.get(Number(line.id)) || 0
    const tiers = Array.isArray(line.tiers) ? line.tiers : []
    if (q > 1 && tiers.length) total += q * Number(line.price) - bestCost(line.price, q, tiers)
  }
  return total
}

// lines: [{ id, quantity, price, tiers }] (нэг бараа нэг л мөр). Combo-г эхэлж
// хэрэглээд үлдсэн ширхэгт шатлал бодох, эсвэл зөвхөн шатлал — хэрэглэгчид
// аль ашигтайг нь сонгоно.
export function computeDiscounts(lines, combos) {
  const quantities = new Map()
  for (const line of lines) {
    quantities.set(Number(line.id), (quantities.get(Number(line.id)) || 0) + Number(line.quantity))
  }
  const withCombos = applyCombos(combos || [], quantities)
  const comboFirst = { comboDiscount: withCombos.discount, qtyDiscount: tierDiscount(lines, withCombos.left) }
  const tiersOnly = { comboDiscount: 0, qtyDiscount: tierDiscount(lines, quantities) }
  return comboFirst.comboDiscount + comboFirst.qtyDiscount >= tiersOnly.qtyDiscount ? comboFirst : tiersOnly
}
