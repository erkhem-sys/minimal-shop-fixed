import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ShoppingBag, Eye, Check } from 'lucide-react'
import { isNewProduct, getDiscountPercent, isLowStock, formatPrice } from '../utils/format'
import { resolveImageUrl } from '../utils/image'
import { useCart } from '../context/CartContext'
import StarRating from './StarRating'
import PriceDisplay from './PriceDisplay'
import WishlistButton from './WishlistButton'
import QuickViewModal from './QuickViewModal'
import { useBestSellers } from '../hooks/useBestSellers'

// Картын аль ч хэсэгт дарахад барааны хуудас нээгдэнэ (нэрийн холбоос бүх картыг
// бүрхэнэ), харин товчнууд түүний дээр тусдаа ажиллана.
export default function ProductCard({ product }) {
  const { addItem, items } = useCart()
  const [quickViewOpen, setQuickViewOpen] = useState(false)
  const bestSeller = useBestSellers().has(product.id)
  const outOfStock = product.stock <= 0
  const discountPercent = getDiscountPercent(product)
  const inCart = items.find((i) => i.id === product.id)?.quantity || 0
  const tier = outOfStock ? null : (product.quantity_tiers || []).find((t) => t.qty <= product.stock)

  // Нэг л тэмдэг: хамгийн чухлыг нь (дууссан → хямдрал → их зарагдсан → шинэ).
  let badge = null
  if (outOfStock) badge = { text: 'Дууссан', className: 'bg-white text-clay' }
  else if (discountPercent > 0) badge = { text: `-${discountPercent}%`, className: 'bg-rust text-white' }
  else if (bestSeller) badge = { text: 'Их зарагдсан', className: 'bg-ink text-white' }
  else if (isNewProduct(product.created_date)) badge = { text: 'Шинэ', className: 'bg-sun text-ink' }

  return (
    <article className="group relative flex flex-col min-w-0">
      <div className="relative aspect-square rounded-2xl overflow-hidden bg-stone">
        <img
          src={resolveImageUrl(product.image)}
          alt=""
          loading="lazy"
          className={`photo transition-transform duration-500 group-hover:scale-105 ${outOfStock ? 'opacity-40' : ''}`}
        />
        {badge && (
          <span className={`absolute top-2.5 left-2.5 rounded-full text-xs font-bold px-2.5 py-1 ${badge.className}`}>
            {badge.text}
          </span>
        )}
        <WishlistButton product={product} className="absolute z-10 top-1.5 right-1.5 md:top-2.5 md:right-2.5" />
        {/* Хурдан харах — зөвхөн том дэлгэцэнд; утсан дээр шууд хуудас нь нээгдэнэ. */}
        <button
          type="button"
          onClick={() => setQuickViewOpen(true)}
          aria-label={`${product.name} — хурдан харах`}
          title="Хурдан харах"
          className="hidden lg:flex absolute z-10 bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-white items-center justify-center
            opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-ink hover:text-white transition"
        >
          <Eye size={17} />
        </button>
      </div>

      <div className="pt-3 flex flex-col flex-1">
        <h3 className="text-sm md:text-[15px] font-medium leading-snug line-clamp-2">
          <Link to={`/products/${product.id}`} className="after:absolute after:inset-0 after:content-['']">
            {product.name}
          </Link>
        </h3>
        {product.review_count > 0 && (
          <div className="flex items-center gap-1 mt-1">
            <StarRating value={product.avg_rating} size={12} />
            <span className="text-xs text-clay">({product.review_count})</span>
          </div>
        )}
        <PriceDisplay product={product} size="card" showPercent={false} className="mt-1.5" />
        {isLowStock(product) ? (
          <p className="text-xs text-rust font-medium mt-0.5">Сүүлийн {product.stock} ширхэг</p>
        ) : (
          tier && (
            <p className="text-xs text-clay mt-0.5">
              {tier.qty} ширхэг {formatPrice(tier.price)}
            </p>
          )
        )}

        <div className="mt-auto pt-3 relative z-10">
          {outOfStock ? (
            <Link to={`/products/${product.id}`} className="btn-secondary w-full !px-3 !py-2.5 !border-rule">
              Ирэхэд мэдэгдэх
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => addItem(product, 1)}
              disabled={inCart >= product.stock}
              aria-label={`${product.name} — сагсанд нэмэх`}
              className="w-full h-11 rounded-full bg-stone text-sm font-semibold inline-flex items-center justify-center gap-2
                transition-colors hover:bg-ink hover:text-white disabled:opacity-60 disabled:hover:bg-stone disabled:hover:text-ink"
            >
              {inCart > 0 ? <Check size={16} /> : <ShoppingBag size={16} />}
              {inCart > 0 ? `Сагсанд ${inCart}` : 'Сагслах'}
            </button>
          )}
        </div>
      </div>
      {quickViewOpen && <QuickViewModal product={product} onClose={() => setQuickViewOpen(false)} />}
    </article>
  )
}
