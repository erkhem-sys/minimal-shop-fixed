import { Gift, Plus } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { useCombos } from '../hooks/useCombos'
import { formatPrice } from '../utils/format'
import { resolveImageUrl } from '../utils/image'
import { computeDiscounts } from '../utils/pricing'

const toLines = (list) =>
  list.map((i) => ({ id: i.id, quantity: i.quantity, price: i.price, tiers: i.quantity_tiers || [] }))
const totalOff = (d) => d.comboDiscount + d.qtyDiscount

// Сагсанд combo-гийн зөвхөн нэг бараа байвал нөгөөг нь нэмэхийг санал болгоно:
// "Live holder нэмбэл 30,000₮ хямдарна". Хоёулаа нөөцтэй үед л харагдана.
// Нэмэхэд бодитоор хэмнэх дүнг сагсны ижил тооцоогоор (computeDiscounts) бодно —
// нэг бараа өөр combo-д аль хэдийн орсон бол санал гаргахгүй.
export default function CartComboSuggest({ className = '' }) {
  const combos = useCombos()
  const { items, addItem } = useCart()
  const inCart = new Set(items.map((i) => Number(i.id)))
  const current = totalOff(computeDiscounts(toLines(items), combos))

  const seen = new Set()
  const offers = []
  for (const c of combos) {
    const hasA = inCart.has(Number(c.product_a_id))
    const hasB = inCart.has(Number(c.product_b_id))
    if (hasA === hasB) continue
    const [have, other] = hasA ? [c.product_a, c.product_b] : [c.product_b, c.product_a]
    if (!(Number(have.stock) > 0 && Number(other.stock) > 0) || seen.has(other.id)) continue
    const gain =
      totalOff(computeDiscounts(toLines([...items, { ...other, quantity: 1 }]), combos)) - current
    if (gain <= 0) continue
    seen.add(other.id)
    offers.push({ combo: c, other, gain })
  }
  if (offers.length === 0) return null

  return (
    <div className={`space-y-3 ${className}`}>
      {offers.slice(0, 2).map(({ combo, other, gain }) => (
        <div key={combo.id} className="flex items-center gap-3 rounded-xl border border-rust/30 bg-rust/5 p-3.5">
          <span className="w-14 h-14 rounded-lg bg-white overflow-hidden shrink-0">
            {other.image && <img src={resolveImageUrl(other.image)} alt="" className="w-full h-full object-cover" />}
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold inline-flex items-center gap-1.5">
              <Gift size={15} className="text-rust shrink-0" /> {formatPrice(gain)} хямдрал авах уу?
            </p>
            <p className="text-xs text-clay mt-0.5 leading-snug">
              <span className="text-ink font-medium">{other.name}</span> нэмбэл хамт авсны хямдрал автоматаар хасагдана.
            </p>
          </div>
          <button
            type="button"
            onClick={() => addItem(other, 1)}
            className="btn-primary !px-3.5 !py-2 text-xs shrink-0"
          >
            <Plus size={14} /> Нэмэх
          </button>
        </div>
      ))}
    </div>
  )
}
