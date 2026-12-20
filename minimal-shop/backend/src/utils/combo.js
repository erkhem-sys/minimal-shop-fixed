// Combo хямдрал: хоёр бараа хамт авбал тогтмол дүнгээр хямдарна.
// frontend/src/utils/combo.js-тэй ижил логик — сагсанд харуулах дүн ба
// серверт бодох дүн таарах ёстой. Серверийн дүн л эцсийнх.
//
// Нэг бараа хэд хэдэн combo-д орж болох тул хамгийн их хямдралтайгаас нь
// эхлэн, барааны тоо ширхэгийг "зарцуулж" тооцно (нэг ширхэг хоёр combo-д
// давхар тооцогдохгүй).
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
