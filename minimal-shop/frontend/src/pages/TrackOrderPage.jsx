import { useState } from 'react'
import { Search, Loader2, AlertCircle } from 'lucide-react'
import api from '../utils/api'
import { formatPrice, formatDate } from '../utils/format'
import OrderProgress from '../components/OrderProgress'
import BankTransferInfo from '../components/BankTransferInfo'

const STATUS_LABELS = {
  pending: 'Хүлээгдэж байна',
  processing: 'Боловсруулж байна',
  shipped: 'Хүргэгдэж байна',
  delivered: 'Хүргэгдсэн',
  cancelled: 'Цуцлагдсан',
}

const DELIVERY_LABELS = { standard: 'Энгийн хүргэлт', express: 'Шуурхай хүргэлт', pickup: 'Өөрөө очиж авах' }
const PAYMENT_LABELS = {
  bank_transfer: 'Банкны шилжүүлэг',
  qr: 'QR төлбөр',
  cash_on_delivery: 'Хүргэлтээр төлөх',
}

export default function TrackOrderPage() {
  const [orderId, setOrderId] = useState('')
  const [phone, setPhone] = useState('')
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setOrder(null)
    try {
      const { data } = await api.get('/orders/track', { params: { id: orderId.trim(), phone: phone.trim() } })
      setOrder({ ...data.order, searchedPhone: phone.trim() })
    } catch (err) {
      setError(err.response?.data?.message || 'Захиалга хайхад алдаа гарлаа.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-xl mx-auto px-5 py-16">
      <p className="eyebrow mb-4"><span className="eyebrow-dot" />Захиалга хянах</p>
      <h1 className="font-display font-bold text-2xl md:text-3xl mb-3">Захиалгаа хянах</h1>
      <p className="text-sm text-clay mb-8">
        Захиалгынхаа дугаар болон захиалга өгөхдөө ашигласан утасны дугаараа оруулна уу.
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 mb-8">
        <input
          type="text"
          required
          value={orderId}
          onChange={(e) => setOrderId(e.target.value)}
          placeholder="Захиалгын дугаар (#)"
          className="input-field"
        />
        <input
          type="tel"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Утасны дугаар"
          className="input-field"
        />
        <button type="submit" disabled={loading} className="btn-primary justify-center shrink-0">
          {loading ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
          Хайх
        </button>
      </form>

      {error && (
        <div className="flex items-center gap-2 text-sm text-rust mb-8">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {order && (
        <div className="border border-rule rounded-xl p-6">
          <div className="flex justify-between items-baseline mb-4">
            <span className="text-sm text-clay">Захиалгын дугаар</span>
            <span className="price-tag text-sm">#{order.id}</span>
          </div>
          <div className="flex justify-between items-baseline mb-4">
            <span className="text-sm text-clay">Огноо</span>
            <span className="text-sm">{formatDate(order.created_at)}</span>
          </div>
          <div className="my-6">
            <OrderProgress status={order.status} />
          </div>
          <div className="flex justify-between items-baseline mb-4">
            <span className="text-sm text-clay">Төлөв</span>
            <span className="text-sm font-medium">{STATUS_LABELS[order.status] || order.status}</span>
          </div>
          <div className="flex justify-between items-baseline mb-4">
            <span className="text-sm text-clay">Төлбөр</span>
            <span className={`text-sm font-medium ${order.is_paid ? 'text-navy' : 'text-rust'}`}>
              {order.is_paid ? 'Төлөгдсөн' : 'Төлөгдөөгүй'}
            </span>
          </div>
          <div className="flex justify-between items-baseline mb-4">
            <span className="text-sm text-clay">Хүргэлт</span>
            <span className="text-sm">{DELIVERY_LABELS[order.delivery_method] || order.delivery_method}</span>
          </div>
          <div className="flex justify-between items-baseline mb-5">
            <span className="text-sm text-clay">Төлбөрийн хэлбэр</span>
            <span className="text-sm">{PAYMENT_LABELS[order.payment_method] || order.payment_method}</span>
          </div>

          <ul className="space-y-2 border-t hairline border-solid pt-4 mb-4">
            {order.items.map((item, i) => (
              <li key={i} className="flex justify-between text-sm">
                <span>{item.product_name} × {item.quantity}</span>
                <span className="price-tag">{formatPrice(item.price * item.quantity)}</span>
              </li>
            ))}
          </ul>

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

          <div className="flex justify-between items-baseline border-t hairline border-solid pt-4">
            <span className="font-medium">Нийт дүн</span>
            <span className="price-tag text-lg text-navy">{formatPrice(order.total)}</span>
          </div>
        </div>
      )}

      {order && order.payment_method === 'bank_transfer' && !order.is_paid && order.status !== 'cancelled' && (
        <BankTransferInfo orderId={order.id} phone={order.searchedPhone} total={order.total} className="mt-5" />
      )}
    </div>
  )
}
