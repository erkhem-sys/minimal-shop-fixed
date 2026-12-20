import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, ShoppingBag, Check, Sparkles } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { useCombos } from '../hooks/useCombos'
import { formatPrice } from '../utils/format'
import { resolveImageUrl } from '../utils/image'

function ComboItem({ product, current }) {
  const body = (
    <>
      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg bg-sand overflow-hidden shrink-0">
        {product.image && (
          <img src={resolveImageUrl(product.image)} alt={product.name} loading="lazy" className="w-full h-full object-cover" />
        )}
      </div>
      <p className="mt-2 text-xs font-medium leading-snug line-clamp-2">{product.name}</p>
      <p className="text-xs text-clay price-tag mt-0.5">{formatPrice(product.price)}</p>
    </>
  )
  if (current) return <div className="flex-1 min-w-0 flex flex-col items-center text-center">{body}</div>
  return (
    <Link to={`/products/${product.id}`} className="flex-1 min-w-0 flex flex-col items-center text-center hover:text-navy">
      {body}
    </Link>
  )
}

// Барааны хуудас: энэ бараа орсон combo ("хамт авбал хямд") санал. Хоёр бараа
// хоёулаа нөөцтэй үед л харагдана; хямдрал сагсанд автоматаар хасагдана.
export default function ComboOffer({ productId, className = '' }) {
  const combos = useCombos()
  const { addItem } = useCart()
  const [addedId, setAddedId] = useState(null)

  const offers = combos.filter(
    (c) =>
      (c.product_a_id === productId || c.product_b_id === productId) &&
      c.product_a.stock > 0 &&
      c.product_b.stock > 0
  )
  if (offers.length === 0) return null

  return (
    <div className={`space-y-3 ${className}`}>
      {offers.map((combo) => {
        // Үзэж буй бараа эхэнд нь харагдана.
        const [first, second] =
          combo.product_a_id === productId ? [combo.product_a, combo.product_b] : [combo.product_b, combo.product_a]
        const fullPrice = Number(first.price) + Number(second.price)
        const comboPrice = fullPrice - Number(combo.discount)
        const added = addedId === combo.id

        return (
          <div key={combo.id} className="rounded-xl border border-navy/20 bg-navy/5 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold inline-flex items-center gap-1.5">
                <Sparkles size={15} className="text-navy" /> Хамт авбал хямд
              </p>
              <span className="rounded-full bg-rust text-white text-[11px] font-semibold px-2.5 py-1">
                {formatPrice(combo.discount)} хэмнэнэ
              </span>
            </div>

            <div className="mt-4 flex items-start gap-2">
              <ComboItem product={first} current />
              <Plus size={18} className="text-clay mt-6 sm:mt-8 shrink-0" />
              <ComboItem product={second} />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-baseline gap-2">
                <span className="price-tag text-lg font-semibold text-navy">{formatPrice(comboPrice)}</span>
                <span className="price-tag text-sm text-clay line-through">{formatPrice(fullPrice)}</span>
              </p>
              {added ? (
                <Link to="/cart" className="btn-primary !py-2.5">
                  <Check size={15} /> Сагс руу очих
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    addItem(first, 1)
                    addItem(second, 1)
                    setAddedId(combo.id)
                  }}
                  className="btn-primary !py-2.5"
                >
                  <ShoppingBag size={15} /> Хоёуланг нь сагслах
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
