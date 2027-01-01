import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Minus, Plus, Trash2, ArrowRight, ShoppingBag, Truck } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { formatPrice } from '../utils/format'
import { resolveImageUrl } from '../utils/image'
import { useShop } from '../hooks/useShop'
import { computeDeliveryFee, deliveryRules, FEE_CATEGORIES } from '../utils/delivery'
import CartRecommendations from '../components/CartRecommendations'
import CartComboSuggest from '../components/CartComboSuggest'
import { useCartDiscounts } from '../hooks/useCombos'

export default function CartPage() {
  const { items, updateQuantity, removeItem, subtotal } = useCart()
  const navigate = useNavigate()
  // Hook-ууд хоосон сагсны return-оос өмнө байх ёстой (React-ийн hook-ийн дүрэм).
  const { comboDiscount, qtyDiscount } = useCartDiscounts(items)
  const rules = deliveryRules(useShop())
  const goodsTotal = subtotal - comboDiscount - qtyDiscount
  const deliveryFee = computeDeliveryFee(items, goodsTotal, rules)
  const total = goodsTotal + deliveryFee
  // Гэр ахуйн бараа байгаа бол босго хүртэл хэр дутааг харуулна.
  const hasFeeItems = items.some((i) => FEE_CATEGORIES.includes(i.category))
  const missingForFree = hasFeeItems && rules.fee > 0 && rules.threshold > 0 ? rules.threshold - goodsTotal : 0

  // Доорх бэхлэгдсэн мөр Messenger товчтой давхцахгүй (index.css).
  const hasItems = items.length > 0
  useEffect(() => {
    document.body.classList.toggle('has-sticky-cta', hasItems)
    return () => document.body.classList.remove('has-sticky-cta')
  }, [hasItems])

  if (items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-5 py-24 text-center">
        <div className="w-16 h-16 rounded-full bg-sand flex items-center justify-center mx-auto mb-5">
          <ShoppingBag size={24} className="text-clay" />
        </div>
        <h1 className="font-display font-bold text-xl mb-2">Таны сагс хоосон байна</h1>
        <p className="text-sm text-clay mb-7">Дэлгүүрээс өөрт хэрэгцээтэй зүйлээ сагсандаа нэмээрэй.</p>
        <Link to="/products" className="btn-primary">
          Бараа үзэх <ArrowRight size={15} />
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-5 md:px-8 pt-6 pb-4 md:py-10">
      <h1 className="section-title mb-5 md:mb-8">Сагс</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-10">
        {/* Items list */}
        <div className="lg:col-span-2 space-y-4">
          {items.map((item) => (
            <div key={item.id} className="flex gap-4 border border-rule rounded-xl p-4">
              <Link to={`/products/${item.id}`} className="w-20 h-20 rounded-lg overflow-hidden bg-stone shrink-0">
                <img src={resolveImageUrl(item.image)} alt={item.name} className="photo" />
              </Link>

              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/products/${item.id}`} className="font-medium text-sm leading-snug hover:text-navy transition-colors">
                    {item.name}
                  </Link>
                  <button
                    onClick={() => removeItem(item.id)}
                    aria-label="Устгах"
                    className="w-10 h-10 -mt-2.5 -mr-2.5 flex items-center justify-center text-clay hover:text-rust shrink-0"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                <p className="price-tag text-sm text-navy mt-1">{formatPrice(item.price)}</p>

                <div className="flex items-center justify-between mt-3">
                  <div className="flex items-center border border-rule rounded-full">
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      className="w-10 h-10 flex items-center justify-center hover:text-navy"
                      aria-label="Хасах"
                    >
                      <Minus size={13} />
                    </button>
                    <span className="w-8 text-center text-sm font-medium">{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      disabled={item.quantity >= item.stock}
                      className="w-10 h-10 flex items-center justify-center hover:text-navy disabled:opacity-30"
                      aria-label="Нэмэх"
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                  <p className="price-tag text-sm font-semibold">{formatPrice(item.price * item.quantity)}</p>
                </div>
              </div>
            </div>
          ))}
          <CartComboSuggest />
        </div>

        {/* Order summary */}
        <div>
          <div className="border border-rule rounded-xl p-6 sticky top-24">
            <p className="eyebrow mb-4"><span className="eyebrow-dot" />Захиалгын мэдээлэл</p>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-clay">Барааны нийт үнэ</span>
                <span className="price-tag">{formatPrice(subtotal)}</span>
              </div>
              {comboDiscount > 0 && (
                <div className="flex justify-between text-rust">
                  <span>Combo хямдрал</span>
                  <span className="price-tag">-{formatPrice(comboDiscount)}</span>
                </div>
              )}
              {qtyDiscount > 0 && (
                <div className="flex justify-between text-rust">
                  <span>Тоо ширхгийн хямдрал</span>
                  <span className="price-tag">-{formatPrice(qtyDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-clay">Хүргэлт</span>
                <span className="price-tag">{deliveryFee === 0 ? 'Үнэгүй' : formatPrice(deliveryFee)}</span>
              </div>
              {missingForFree > 0 && (
                <div className="rounded-xl bg-stone px-3.5 py-3">
                  <p className="flex items-start gap-2 text-xs leading-snug">
                    <Truck size={15} className="shrink-0" />
                    <span>Дахиад <b>{formatPrice(missingForFree)}</b>-ийн бараа нэмбэл хүргэлт үнэгүй</span>
                  </p>
                  <div className="mt-2.5 h-1.5 rounded-full bg-white overflow-hidden" aria-hidden="true">
                    <div className="h-full rounded-full bg-sun" style={{ width: `${Math.min(100, (goodsTotal / rules.threshold) * 100)}%` }} />
                  </div>
                </div>
              )}
            </div>

            <div className="border-t hairline border-solid mt-4 pt-4 flex justify-between items-baseline">
              <span className="font-medium">Нийт дүн</span>
              <span className="price-tag text-xl text-navy">{formatPrice(total)}</span>
            </div>

            <button onClick={() => navigate('/checkout')} className="btn-primary w-full justify-center mt-6 !px-4 hidden lg:inline-flex">
              Захиалга баталгаажуулах <ArrowRight size={15} />
            </button>

            <Link to="/products" className="block text-center text-sm text-clay hover:text-navy mt-4">
              Үргэлжлүүлэн бараа үзэх
            </Link>
          </div>
        </div>
      </div>

      <CartRecommendations productIds={items.map((i) => i.id)} className="mt-12 md:mt-16" />

      {/* Утсан дээр захиалах товч үргэлж харагдана. */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-white border-t border-rule px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex items-center gap-4">
        <div>
          <p className="text-[11px] text-clay leading-tight">Нийт дүн</p>
          <p className="price-tag text-lg !font-bold leading-tight">{formatPrice(total)}</p>
        </div>
        <button type="button" onClick={() => navigate('/checkout')} className="btn-primary flex-1">
          Захиалах <ArrowRight size={16} />
        </button>
      </div>
    </div>
  )
}
