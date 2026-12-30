import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Loader2, Printer, ArrowLeft } from 'lucide-react'
import api from '../../utils/api'
import { formatPrice, formatDate } from '../../utils/format'
import { resolveImageUrl } from '../../utils/image'
import { useShop } from '../../hooks/useShop'

const DELIVERY_LABELS = { standard: 'Энгийн хүргэлт', express: 'Шуурхай хүргэлт', pickup: 'Өөрөө очиж авах' }
const PAYMENT_LABELS = {
  bank_transfer: 'Банкны шилжүүлэг',
  qr: 'QR төлбөр',
  cash_on_delivery: 'Хүргэлтээр төлөх',
}
const DELIVERY_FEES = { standard: 0, express: 12000, pickup: 0 }

// Захиалга тус бүрээр хэвлэж болох "Зарлагын падаан" — барааг хүргэлтэд
// гаргахдаа хавсаргаж болох, админд зориулсан баримт. Админ layout-гүйгээр
// (sidebar/header-гүй) тусад нь зурж, цаасан дээр цэвэр хэвлэгдэхээр хийсэн.
export default function AdminOrderVoucherPage() {
  const shop = useShop()
  const { id } = useParams()
  const [order, setOrder] = useState(null)
  const [signatureImage, setSignatureImage] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let active = true
    async function fetchOrder() {
      setLoading(true)
      setError(null)
      try {
        const [orderRes, settingsRes] = await Promise.all([
          api.get(`/orders/${id}`),
          api.get('/settings/admin').catch(() => null),
        ])
        if (!active) return
        setOrder(orderRes.data.order)
        setSignatureImage(settingsRes?.data?.settings?.signatureImage || '')
      } catch {
        if (active) setError('Захиалга олдсонгүй.')
      } finally {
        if (active) setLoading(false)
      }
    }
    fetchOrder()
    return () => {
      active = false
    }
  }, [id])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-clay gap-2">
        <Loader2 size={16} className="animate-spin" /> Уншиж байна...
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-rust">
        {error || 'Захиалга олдсонгүй.'}
      </div>
    )
  }

  // Захиалгад хадгалсан төлбөр (гэр ахуйн бараа); хуучин захиалгад аргын тогтмол үнэ.
  const deliveryFee = Number(order.delivery_fee) > 0 ? Number(order.delivery_fee) : DELIVERY_FEES[order.delivery_method] ?? 0
  const subtotal = order.items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0)

  return (
    <div className="min-h-screen bg-sand print:bg-white">
      <div className="max-w-2xl mx-auto px-5 py-6 print:hidden flex items-center justify-between">
        <Link to="/admin/orders" className="inline-flex items-center gap-1.5 text-sm font-medium text-clay hover:text-ink">
          <ArrowLeft size={15} /> Захиалга руу буцах
        </Link>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-full bg-ink text-white text-sm font-semibold px-5 py-2.5 hover:bg-navy transition-colors"
        >
          <Printer size={15} /> Хэвлэх
        </button>
      </div>

      <div className="max-w-2xl mx-auto bg-white border border-rule rounded-xl p-8 mb-10 print:border-none print:rounded-none print:p-0 print:max-w-none">
        <div className="flex items-start justify-between mb-6">
          <div>
            <p className="font-display font-bold text-lg uppercase">{shop.shopName}</p>
            <p className="text-xs text-clay">Утас: {shop.shopPhone} · {shop.shopEmail}</p>
          </div>
          <div className="text-right">
            <p className="font-display font-bold text-xl">ЗАРЛАГЫН ПАДААН</p>
            <p className="text-xs text-clay">№ {order.id} · {formatDate(order.created_at)}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 mb-6 pb-6 border-b hairline border-solid text-sm">
          <div>
            <p className="text-xs font-semibold text-clay uppercase tracking-wide mb-1">Илгээгч</p>
            <p>{shop.shopName}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-clay uppercase tracking-wide mb-1">Хүлээн авагч</p>
            <p>{order.customer.name} · {order.customer.phone}</p>
            <p className="text-clay">{order.customer.district}, {order.customer.address}</p>
          </div>
        </div>

        <table className="w-full text-sm mb-6">
          <thead>
            <tr className="border-b hairline border-solid text-left text-xs text-clay uppercase tracking-wide">
              <th className="py-2 pr-2 w-8">№</th>
              <th className="py-2 pr-2">Барааны нэр</th>
              <th className="py-2 pr-2 text-right w-20">Тоо</th>
              <th className="py-2 pr-2 text-right w-28">Нэгж үнэ</th>
              <th className="py-2 text-right w-28">Дүн</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item, i) => (
              <tr key={item.id || i} className="border-b hairline border-solid">
                <td className="py-2 pr-2 text-clay">{i + 1}</td>
                <td className="py-2 pr-2">{item.product_name}</td>
                <td className="py-2 pr-2 text-right">{item.quantity}</td>
                <td className="py-2 pr-2 text-right price-tag">{formatPrice(item.price)}</td>
                <td className="py-2 text-right price-tag">{formatPrice(item.price * item.quantity)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end mb-8">
          <div className="w-56 space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-clay">Барааны дүн</span>
              <span className="price-tag">{formatPrice(subtotal)}</span>
            </div>
            {Number(order.combo_discount) > 0 && (
              <div className="flex justify-between">
                <span className="text-clay">Combo хямдрал</span>
                <span className="price-tag">-{formatPrice(order.combo_discount)}</span>
              </div>
            )}
            {Number(order.qty_discount) > 0 && (
              <div className="flex justify-between">
                <span className="text-clay">Тоо ширхгийн хямдрал</span>
                <span className="price-tag">-{formatPrice(order.qty_discount)}</span>
              </div>
            )}
            {Number(order.discount) > 0 && (
              <div className="flex justify-between">
                <span className="text-clay">Хямдрал ({order.promo_code})</span>
                <span className="price-tag">-{formatPrice(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-clay">Хүргэлт ({DELIVERY_LABELS[order.delivery_method] || order.delivery_method})</span>
              <span className="price-tag">{deliveryFee === 0 ? 'Үнэгүй' : formatPrice(deliveryFee)}</span>
            </div>
            <div className="flex justify-between font-semibold text-base pt-1.5 border-t hairline border-solid">
              <span>Нийт дүн</span>
              <span className="price-tag">{formatPrice(order.total)}</span>
            </div>
            <p className="text-xs text-clay pt-1">
              Төлбөр: {PAYMENT_LABELS[order.payment_method] || order.payment_method} ·{' '}
              {order.is_paid ? 'Төлөгдсөн' : 'Төлөгдөөгүй'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-10 text-sm">
          <div>
            <div className="h-14 flex items-end">
              {signatureImage && <img src={resolveImageUrl(signatureImage)} alt="" className="max-h-14 object-contain" />}
            </div>
            <p className="border-t hairline border-solid pt-1">Тушаасан</p>
            <p className="text-xs text-clay">(гарын үсэг)</p>
          </div>
          <div>
            <p className="mb-8">Хүлээн авсан: _____________________</p>
            <p className="text-xs text-clay">(гарын үсэг)</p>
          </div>
        </div>
      </div>
    </div>
  )
}
