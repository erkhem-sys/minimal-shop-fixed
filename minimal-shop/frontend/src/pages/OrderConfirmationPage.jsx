import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CheckCircle2, Loader2 } from 'lucide-react'
import api from '../utils/api'
import { formatPrice, formatDate } from '../utils/format'
import { trackPurchase } from '../utils/analytics'
import BankTransferInfo from '../components/BankTransferInfo'

// Checkout захиалгын дугаар + утсыг энд хадгалдаг. Зочин (нэвтрээгүй)
// хэрэглэгч /orders/:id-г харах эрхгүй тул захиалга хянах эндпойнтоор
// (дугаар + утас) мэдээллээ авна.
function readLastOrder(orderId) {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem('last-order') || 'null')
    return saved && String(saved.id) === String(orderId) ? saved : null
  } catch {
    return null
  }
}

export default function OrderConfirmationPage() {
  const { orderId } = useParams()
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const trackedRef = useRef(false)

  useEffect(() => {
    let active = true
    async function fetchOrder() {
      try {
        let data
        try {
          ;({ data } = await api.get(`/orders/${orderId}`))
        } catch (err) {
          const saved = readLastOrder(orderId)
          if (!saved) throw err
          ;({ data } = await api.get('/orders/track', { params: { id: orderId, phone: saved.phone } }))
        }
        if (active) {
          setOrder(data.order)
          if (!trackedRef.current) {
            trackedRef.current = true
            trackPurchase(data.order)
          }
        }
      } catch {
        if (active) setError('Захиалгын мэдээлэл олдсонгүй.')
      } finally {
        if (active) setLoading(false)
      }
    }
    fetchOrder()
    return () => {
      active = false
    }
  }, [orderId])

  return (
    <div className="max-w-2xl mx-auto px-5 py-20 text-center">
      <div className="w-16 h-16 rounded-full bg-navy/10 flex items-center justify-center mx-auto mb-5">
        <CheckCircle2 size={28} className="text-navy" />
      </div>
      <h1 className="font-display font-bold text-2xl mb-2">Захиалга баталгаажлаа</h1>
      <p className="text-sm text-clay mb-8">
        Таны захиалгыг хүлээн авлаа. Бид удахгүй тантай холбогдох болно.
      </p>

      {loading && (
        <div className="flex items-center justify-center gap-2 text-sm text-clay">
          <Loader2 size={16} className="animate-spin" /> Уншиж байна...
        </div>
      )}

      {error && <p className="text-sm text-rust">{error}</p>}

      {order && (
        <div className="border border-rule rounded-xl p-6 text-left">
          <div className="flex justify-between items-baseline mb-4">
            <span className="text-sm text-clay">Захиалгын дугаар</span>
            <span className="price-tag text-sm">#{order.id}</span>
          </div>
          <div className="flex justify-between items-baseline mb-4">
            <span className="text-sm text-clay">Огноо</span>
            <span className="text-sm">{formatDate(order.created_at)}</span>
          </div>
          {Number(order.combo_discount) > 0 && (
            <div className="flex justify-between items-baseline mb-4">
              <span className="text-sm text-rust">Combo хямдрал</span>
              <span className="price-tag text-sm text-rust">-{formatPrice(order.combo_discount)}</span>
            </div>
          )}
          {Number(order.qty_discount) > 0 && (
            <div className="flex justify-between items-baseline mb-4">
              <span className="text-sm text-rust">Тоо ширхгийн хямдрал</span>
              <span className="price-tag text-sm text-rust">-{formatPrice(order.qty_discount)}</span>
            </div>
          )}
          {Number(order.discount) > 0 && (
            <div className="flex justify-between items-baseline mb-4">
              <span className="text-sm text-rust">Хямдрал ({order.promo_code})</span>
              <span className="price-tag text-sm text-rust">-{formatPrice(order.discount)}</span>
            </div>
          )}
          {Number(order.delivery_fee) > 0 && (
            <div className="flex justify-between items-baseline mb-4">
              <span className="text-sm text-clay">Хүргэлтийн төлбөр</span>
              <span className="price-tag text-sm">{formatPrice(order.delivery_fee)}</span>
            </div>
          )}
          <div className="flex justify-between items-baseline border-t hairline border-solid pt-4">
            <span className="font-medium">Нийт дүн</span>
            <span className="price-tag text-lg text-navy">{formatPrice(order.total)}</span>
          </div>
        </div>
      )}

      {order && order.payment_method === 'bank_transfer' && !order.is_paid && order.status !== 'cancelled' && (
        <BankTransferInfo
          orderId={order.id}
          phone={readLastOrder(orderId)?.phone || order.customer_phone}
          total={order.total}
          className="mt-6"
        />
      )}

      <div className="flex flex-wrap items-center justify-center gap-3 mt-8">
        <Link to="/products" className="btn-primary">Дэлгүүр лүү буцах</Link>
      </div>
    </div>
  )
}
