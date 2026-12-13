import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { X, Minus, Plus, ShoppingBag, Check, Loader2, ArrowRight, Flame } from 'lucide-react'
import { isLowStock } from '../utils/format'
import StockAlertForm from './StockAlertForm'
import api from '../utils/api'
import { resolveImageUrl } from '../utils/image'
import { useCart } from '../context/CartContext'
import PriceDisplay from './PriceDisplay'
import StarRating from './StarRating'

// Барааны жагсаалтаас хуудас солихгүйгээр барааг хурдан харж, сагсанд нэмэх цонх.
// Жагсаалтын өгөгдөл (зураг, нэр, үнэ) шууд харагдаж, бүрэн мэдээлэл (галерей,
// тайлбар) араас нь ачаалагдана.
export default function QuickViewModal({ product: listProduct, onClose }) {
  const { addItem } = useCart()
  const [product, setProduct] = useState(listProduct)
  const [loading, setLoading] = useState(true)
  const [activeImage, setActiveImage] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const [added, setAdded] = useState(false)

  useEffect(() => {
    let active = true
    api
      .get(`/products/${listProduct.id}`)
      .then(({ data }) => {
        if (active && data.product) setProduct(data.product)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [listProduct.id])

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
    }
  }, [onClose])

  const gallery = [product.image, ...(product.images || [])].filter(
    (img, i, arr) => img && arr.indexOf(img) === i
  )
  const outOfStock = product.stock <= 0

  function handleAdd() {
    addItem(product, quantity)
    setAdded(true)
    setTimeout(() => setAdded(false), 1600)
  }

  // ProductCard нь <Link> дотор байдаг тул portal-оос гарсан click/event
  // React-ийн модоор дамжиж Link-ийг идэвхжүүлэхээс сэргийлж зогсооно.
  return createPortal(
    <div
      className="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      onClick={(e) => {
        e.stopPropagation()
        onClose()
      }}
    >
      <div
        className="bg-white w-full sm:max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Хаах"
          className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-white/90 hover:bg-sand flex items-center justify-center"
        >
          <X size={18} />
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 p-5 sm:p-7">
          <div>
            <div className="aspect-square rounded-xl overflow-hidden bg-sand">
              <img
                src={resolveImageUrl(gallery[activeImage] || gallery[0])}
                alt={product.name}
                className="w-full h-full object-contain"
              />
            </div>
            {gallery.length > 1 && (
              <div className="mt-2.5 grid grid-cols-5 gap-2">
                {gallery.map((img, i) => (
                  <button
                    key={img + i}
                    type="button"
                    onClick={() => setActiveImage(i)}
                    aria-label={`Зураг ${i + 1}`}
                    className={`aspect-square rounded-lg overflow-hidden bg-sand border-2 ${
                      activeImage === i ? 'border-navy' : 'border-transparent hover:border-rule'
                    }`}
                  >
                    <img src={resolveImageUrl(img)} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col">
            <h2 className="font-display font-bold text-xl leading-snug pr-8">{product.name}</h2>
            {product.review_count > 0 && (
              <div className="flex items-center gap-1.5 mt-2">
                <StarRating value={product.avg_rating} size={13} />
                <span className="text-xs text-clay">({product.review_count})</span>
              </div>
            )}
            <PriceDisplay product={product} size="lg" className="mt-3" />
            {isLowStock(product) && (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-rust mt-2">
                <Flame size={13} /> Ердөө {product.stock} ширхэг үлдлээ
              </p>
            )}

            {loading ? (
              <div className="flex items-center gap-2 text-xs text-clay mt-4">
                <Loader2 size={13} className="animate-spin" /> Уншиж байна...
              </div>
            ) : (
              product.description && (
                <p className="text-sm text-clay leading-relaxed mt-4 line-clamp-6 whitespace-pre-line">
                  {product.description}
                </p>
              )
            )}

            <div className="mt-auto pt-6 space-y-3">
              {outOfStock ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-rust">Дууссан</p>
                  <StockAlertForm productId={product.id} compact />
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <div className="inline-flex items-center border border-rule rounded-full">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Хасах"
                      className="w-9 h-9 flex items-center justify-center"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="w-8 text-center text-sm price-tag">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                      aria-label="Нэмэх"
                      className="w-9 h-9 flex items-center justify-center"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                  <button type="button" onClick={handleAdd} className="btn-primary flex-1 justify-center">
                    {added ? <Check size={15} /> : <ShoppingBag size={15} />}
                    {added ? 'Нэмэгдлээ' : 'Сагсанд нэмэх'}
                  </button>
                </div>
              )}
              <Link
                to={`/products/${product.id}`}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-navy hover:underline"
              >
                Дэлгэрэнгүй үзэх <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
