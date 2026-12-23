import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ShoppingBag, Images, Film, Eye, Flame, BadgeCheck } from 'lucide-react'
import { isNewProduct, getDiscountPercent, isLowStock } from '../utils/format'
import { resolveImageUrl } from '../utils/image'
import { useCart } from '../context/CartContext'
import StarRating from './StarRating'
import PriceDisplay from './PriceDisplay'
import QuickViewModal from './QuickViewModal'
import { useBestSellers } from '../hooks/useBestSellers'

export default function ProductCard({ product }) {
  const { addItem } = useCart()
  const outOfStock = product.stock <= 0
  const extraImageCount = (product.image_count || 0) - 1
  const isNew = isNewProduct(product.created_date)
  const discountPercent = getDiscountPercent(product)
  const lowStock = isLowStock(product)
  const [quickViewOpen, setQuickViewOpen] = useState(false)
  const bestSeller = useBestSellers().has(product.id)

  function handleQuickView(e) {
    e.preventDefault()
    e.stopPropagation()
    setQuickViewOpen(true)
  }

  function handleQuickAdd(e) {
    e.preventDefault()
    e.stopPropagation()
    if (!outOfStock) addItem(product, 1)
  }

  return (
    <Link to={`/products/${product.id}`} className="card group flex flex-col overflow-hidden">
      <div className="relative aspect-square overflow-hidden bg-sand">
        <img
          src={resolveImageUrl(product.image)}
          alt={product.name}
          loading="lazy"
          className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
        />
        {outOfStock && (
          <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
            <span className="text-xs font-semibold text-clay uppercase tracking-wide">Дууссан</span>
          </div>
        )}

        {discountPercent > 0 && !outOfStock && (
          <span className="absolute top-3 right-3 rounded-full bg-rust text-white text-[10px] font-semibold px-2.5 py-1">
            -{discountPercent}%
          </span>
        )}

        {isNew && !discountPercent && !outOfStock && (
          <span className="absolute top-3 right-3 rounded-full bg-navy text-white text-[10px] font-semibold px-2.5 py-1">
            Шинэ
          </span>
        )}

        {(extraImageCount > 0 || product.video) && (
          <div className="absolute top-3 left-3 flex items-center gap-1.5">
            {extraImageCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/90 text-ink text-[10px] font-semibold px-2 py-1">
                <Images size={11} /> {extraImageCount + 1}
              </span>
            )}
            {product.video && (
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-white/90 text-ink">
                <Film size={11} />
              </span>
            )}
          </div>
        )}


        <button
          onClick={handleQuickView}
          aria-label="Хурдан харах"
          title="Хурдан харах"
          className="absolute bottom-3 right-14 w-9 h-9 rounded-full bg-white shadow-md flex items-center
            justify-center text-ink hover:bg-ink hover:text-white transition-colors"
        >
          <Eye size={15} />
        </button>

        <button
          onClick={handleQuickAdd}
          disabled={outOfStock}
          aria-label="Сагсанд нэмэх"
          className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-white shadow-md flex items-center
            justify-center text-ink hover:bg-ink hover:text-white transition-colors
            disabled:opacity-0"
        >
          <ShoppingBag size={15} />
        </button>
      </div>
      <div className="p-4 flex flex-col gap-1">
        {bestSeller && !outOfStock && (
          <span className="self-start inline-flex items-center gap-1 rounded-full bg-ink text-white text-[10px] font-semibold px-2 py-0.5 mb-0.5">
            <BadgeCheck size={11} /> Их зарагдсан
          </span>
        )}
        <p className="text-sm font-medium leading-snug line-clamp-2">{product.name}</p>
        {product.review_count > 0 && (
          <div className="flex items-center gap-1">
            <StarRating value={product.avg_rating} size={11} />
            <span className="text-xs text-clay">({product.review_count})</span>
          </div>
        )}
        <div className="mt-1 flex items-center justify-between gap-2 flex-wrap">
          <PriceDisplay product={product} size="sm" />
          {lowStock && (
            <span className="inline-flex items-center gap-1 text-rust text-[11px] font-semibold">
              <Flame size={12} /> {product.stock} үлдсэн
            </span>
          )}
        </div>
      </div>
      {quickViewOpen && <QuickViewModal product={product} onClose={() => setQuickViewOpen(false)} />}
    </Link>
  )
}
