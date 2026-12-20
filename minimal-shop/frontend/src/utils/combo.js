// Combo хямдралын тооцоо — backend/src/utils/combo.js-тэй ижил логик. Сагсанд
// харуулах дүн; эцсийн дүнг захиалга үүсгэх үед сервер дахин бодно.
export function applyCombos(combos, quantities) {
  const left = new Map(quantities)
  const applied = []
  let discount = 0

  const sorted = [...combos].sort((a, b) => Number(b.discount) - Number(a.discount))
  for (const combo of sorted) {
    const a = Number(combo.product_a_id)
    const b = Number(combo.product_b_id)
    const sets = Math.min(left.get(a) || 0, left.get(b) || 0)
    if (sets <= 0) continue
    left.set(a, left.get(a) - sets)
    left.set(b, left.get(b) - sets)
    const amount = sets * Number(combo.discount)
    discount += amount
    applied.push({ id: combo.id, sets, discount: amount })
  }

  return { discount, applied, left }
}

export function cartQuantities(items) {
  const map = new Map()
  for (const item of items) map.set(Number(item.id), (map.get(Number(item.id)) || 0) + Number(item.quantity))
  return map
}
