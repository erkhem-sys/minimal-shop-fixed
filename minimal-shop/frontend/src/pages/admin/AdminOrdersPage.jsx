import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Trash2, CheckCircle2, Circle, Printer, Download, X, Plus } from 'lucide-react'
import api from '../../utils/api'
import { formatPrice, formatDate } from '../../utils/format'
import { exportOrdersToExcel } from '../../utils/exportOrders'
import { NEW_ORDER_EVENT } from '../../hooks/useNewOrderAlerts'
import { sourceLabel } from '../../utils/sourceLabels'
import NexpressActions from '../../components/admin/NexpressActions'

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Хүлээгдэж байна' },
  { value: 'processing', label: 'Боловсруулж байна' },
  { value: 'shipped', label: 'Хүргэгдэж байна' },
  { value: 'delivered', label: 'Хүргэгдсэн' },
  { value: 'cancelled', label: 'Цуцлагдсан' },
]

const EMPTY_FILTERS = { dateFrom: '', dateTo: '', status: '', paid: '' }

// "2026-12-01" хэлбэрийн огноог хэрэглэгчийн цагийн бүсээр тухайн өдрийн
// эхлэл (00:00) эсвэл төгсгөл (23:59:59.999) болгон хувиргана.
function parseDayBoundary(value, endOfDay) {
  if (!value) return null
  const [y, m, d] = value.split('-').map(Number)
  return endOfDay ? new Date(y, m - 1, d, 23, 59, 59, 999) : new Date(y, m - 1, d)
}

function todayString() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const filterInputClass =
  'w-full text-sm border border-rule rounded-lg px-3 py-2 bg-white outline-none focus:border-navy'

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [payingId, setPayingId] = useState(null)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [exporting, setExporting] = useState(false)
  // Nexpress холболт (Render-т NEXPRESS_VID тохируулсан эсэх).
  const [nexInfo, setNexInfo] = useState(null)
  const [nexTesting, setNexTesting] = useState(false)

  useEffect(() => {
    api.get('/nexpress/info').then(({ data }) => setNexInfo(data)).catch(() => {})
  }, [])

  async function handleNexpressTest() {
    setNexTesting(true)
    try {
      const { data } = await api.post('/nexpress/test')
      window.alert(`✅ Nexpress холболт ажиллаж байна.\nТуршилтын үнэ: ${data.quote?.formatted?.total || data.quote?.total} (${data.quote?.km} км). Хүргэлт үүсээгүй.`)
    } catch (err) {
      window.alert(`❌ ${err.response?.data?.message || 'Nexpress-тэй холбогдож чадсангүй.'}`)
    } finally {
      setNexTesting(false)
    }
  }

  function mergeOrder(patch) {
    if (!patch) return
    setOrders((prev) => prev.map((o) => (o.id === patch.id ? { ...o, ...patch } : o)))
  }

  useEffect(() => {
    fetchOrders()
    // Шинэ захиалга ирэхэд (AdminLayout-ийн мэдэгдэл) жагсаалтыг чимээгүй шинэчилнэ.
    const onNewOrder = () => fetchOrders({ silent: true })
    window.addEventListener(NEW_ORDER_EVENT, onNewOrder)
    return () => window.removeEventListener(NEW_ORDER_EVENT, onNewOrder)
  }, [])

  const filteredOrders = useMemo(() => {
    const from = parseDayBoundary(filters.dateFrom, false)
    const to = parseDayBoundary(filters.dateTo, true)
    return orders.filter((o) => {
      const created = new Date(o.created_at)
      if (from && created < from) return false
      if (to && created > to) return false
      if (filters.status && o.status !== filters.status) return false
      if (filters.paid === 'paid' && !o.is_paid) return false
      if (filters.paid === 'unpaid' && o.is_paid) return false
      return true
    })
  }, [orders, filters])

  const filteredTotal = filteredOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0)
  const hasActiveFilters = Object.values(filters).some(Boolean)

  function updateFilter(key, value) {
    setFilters((prev) => ({ ...prev, [key]: value }))
  }

  async function handleExport() {
    setExporting(true)
    try {
      await exportOrdersToExcel(filteredOrders, `zakhialga-${todayString()}.xlsx`)
    } catch {
      window.alert('Excel файл үүсгэхэд алдаа гарлаа.')
    } finally {
      setExporting(false)
    }
  }

  async function fetchOrders({ silent = false } = {}) {
    if (!silent) setLoading(true)
    try {
      const { data } = await api.get('/orders')
      setOrders(data.orders || [])
    } catch {
      if (!silent) setOrders([])
    } finally {
      setLoading(false)
    }
  }

  async function handleStatusChange(orderId, status) {
    setUpdatingId(orderId)
    try {
      await api.put(`/orders/${orderId}`, { status })
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)))
    } catch {
      window.alert('Захиалгын төлөв шинэчлэхэд алдаа гарлаа.')
    } finally {
      setUpdatingId(null)
    }
  }

  async function handlePaidToggle(orderId, currentIsPaid) {
    setPayingId(orderId)
    try {
      await api.put(`/orders/${orderId}`, { is_paid: !currentIsPaid })
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, is_paid: !currentIsPaid } : o)))
    } catch {
      window.alert('Төлбөрийн төлөв шинэчлэхэд алдаа гарлаа.')
    } finally {
      setPayingId(null)
    }
  }

  async function handleDelete(orderId) {
    if (!window.confirm(`Захиалга #${orderId}-ыг устгахдаа итгэлтэй байна уу? Энэ үйлдлийг буцаах боломжгүй.`)) return
    setDeletingId(orderId)
    try {
      await api.delete(`/orders/${orderId}`)
      setOrders((prev) => prev.filter((o) => o.id !== orderId))
    } catch {
      window.alert('Захиалга устгахад алдаа гарлаа.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between flex-wrap gap-3 mb-6">
        <h1 className="font-display font-bold text-2xl">Захиалга</h1>
        <div className="flex flex-wrap gap-2">
        {nexInfo?.configured && (
          <button
            onClick={handleNexpressTest}
            disabled={nexTesting}
            className="inline-flex items-center gap-2 text-sm font-semibold rounded-full px-4 py-2 border border-rule hover:border-navy disabled:opacity-50 transition-colors"
          >
            {nexTesting && <Loader2 size={15} className="animate-spin" />}
            Nexpress шалгах
          </button>
        )}
        <Link
          to="/admin/orders/new"
          className="inline-flex items-center gap-2 text-sm font-semibold rounded-full px-4 py-2 border border-navy text-navy hover:bg-navy hover:text-white transition-colors"
        >
          <Plus size={15} /> Захиалга нэмэх
        </Link>
        <button
          onClick={handleExport}
          disabled={loading || exporting || filteredOrders.length === 0}
          className="inline-flex items-center gap-2 text-sm font-semibold rounded-full px-4 py-2 bg-navy text-white hover:bg-navy/90 disabled:opacity-50 transition-colors"
        >
          {exporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
          Excel татах
        </button>
        </div>
      </div>

      <div className="bg-white border border-rule rounded-xl p-4 mb-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <label className="block">
            <span className="block text-xs text-clay mb-1">Эхлэх огноо</span>
            <input
              type="date"
              value={filters.dateFrom}
              max={filters.dateTo || undefined}
              onChange={(e) => updateFilter('dateFrom', e.target.value)}
              className={filterInputClass}
            />
          </label>
          <label className="block">
            <span className="block text-xs text-clay mb-1">Дуусах огноо</span>
            <input
              type="date"
              value={filters.dateTo}
              min={filters.dateFrom || undefined}
              onChange={(e) => updateFilter('dateTo', e.target.value)}
              className={filterInputClass}
            />
          </label>
          <label className="block">
            <span className="block text-xs text-clay mb-1">Төлөв</span>
            <select
              value={filters.status}
              onChange={(e) => updateFilter('status', e.target.value)}
              className={filterInputClass}
            >
              <option value="">Бүгд</option>
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-xs text-clay mb-1">Төлбөр</span>
            <select
              value={filters.paid}
              onChange={(e) => updateFilter('paid', e.target.value)}
              className={filterInputClass}
            >
              <option value="">Бүгд</option>
              <option value="paid">Төлөгдсөн</option>
              <option value="unpaid">Төлөгдөөгүй</option>
            </select>
          </label>
        </div>

        {!loading && (
          <div className="flex items-center justify-between flex-wrap gap-2 mt-3 pt-3 border-t hairline border-solid">
            <p className="text-xs text-clay">
              {filteredOrders.length} захиалга · Нийт{' '}
              <span className="price-tag font-semibold text-ink">{formatPrice(filteredTotal)}</span>
            </p>
            {hasActiveFilters && (
              <button
                onClick={() => setFilters(EMPTY_FILTERS)}
                className="inline-flex items-center gap-1 text-xs text-clay hover:text-ink"
              >
                <X size={13} /> Шүүлтүүр арилгах
              </button>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-clay">
          <Loader2 size={16} className="animate-spin" /> Уншиж байна...
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((order) => (
            <div key={order.id} className="bg-white border border-rule rounded-xl p-5">
              <div className="flex items-center justify-between flex-wrap gap-3 mb-3">
                <div>
                  <p className="font-medium text-sm">Захиалга #{order.id}</p>
                  <p className="text-xs text-clay">
                    {formatDate(order.created_at)}
                    {order.source && (
                      <span
                        className="ml-2 inline-flex items-center rounded-full bg-sand text-ink text-[11px] font-medium px-2 py-0.5"
                        title={order.campaign ? `Кампанит ажил: ${order.campaign}` : 'Хэрэглэгч хаанаас ирсэн'}
                      >
                        {sourceLabel(order.source)}
                        {order.campaign && <span className="text-clay">&nbsp;· {order.campaign}</span>}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span className="price-tag text-sm font-semibold">{formatPrice(order.total)}</span>
                  <button
                    onClick={() => handlePaidToggle(order.id, order.is_paid)}
                    disabled={payingId === order.id}
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold rounded-full px-3 py-1.5 transition-colors disabled:opacity-50 ${
                      order.is_paid
                        ? 'bg-navy/10 text-navy hover:bg-navy/15'
                        : 'bg-rust-light text-rust hover:bg-rust-light/70'
                    }`}
                  >
                    {payingId === order.id ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : order.is_paid ? (
                      <CheckCircle2 size={13} />
                    ) : (
                      <Circle size={13} />
                    )}
                    {order.is_paid ? 'Төлөгдсөн' : 'Төлөгдөөгүй'}
                  </button>
                  <select
                    value={order.status}
                    onChange={(e) => handleStatusChange(order.id, e.target.value)}
                    disabled={updatingId === order.id}
                    className="text-sm border border-rule rounded-full px-3 py-1.5 outline-none focus:border-navy"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  <Link
                    to={`/admin/orders/${order.id}/voucher`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Падаан хэвлэх"
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-ink hover:bg-sand"
                  >
                    <Printer size={15} />
                  </Link>
                  <button
                    onClick={() => handleDelete(order.id)}
                    disabled={deletingId === order.id}
                    aria-label="Устгах"
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-rust hover:bg-rust-light disabled:opacity-50"
                  >
                    {deletingId === order.id ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                  </button>
                </div>
              </div>

              {order.customer && (
                <p className="text-xs text-clay">
                  {order.customer.name} · {order.customer.phone}
                  {order.customer.email && <> · {order.customer.email}</>} · {order.customer.district}, {order.customer.address}
                  {order.customer_lat != null && order.customer_lng != null && (
                    <>
                      {' · '}
                      <a
                        href={`https://www.google.com/maps?q=${order.customer_lat},${order.customer_lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-navy font-medium hover:underline"
                      >
                        📍 Газрын зураг
                      </a>
                    </>
                  )}
                </p>
              )}

              {(order.gift_message || order.gift_sender_phone) && (
                <div className="text-xs rounded-lg bg-rust-light px-3 py-2">
                  <p className="font-semibold text-rust">
                    🎁 Бэлэг
                    {order.gift_sender_phone && (
                      <>
                        {' · илгээгч: '}
                        <a href={`tel:${order.gift_sender_phone}`} className="font-mono hover:underline">{order.gift_sender_phone}</a>
                        <span className="font-normal"> — төлбөрөө илгээгчтэй тохирно уу</span>
                      </>
                    )}
                  </p>
                  {order.gift_message && order.gift_message !== '🎁' && (
                    <p className="mt-1 whitespace-pre-line">"{order.gift_message}"</p>
                  )}
                </div>
              )}

              <NexpressActions order={order} info={nexInfo} onUpdated={mergeOrder} />

              {order.items && (
                <ul className="mt-3 pt-3 border-t hairline border-solid space-y-1">
                  {order.items.map((item, i) => (
                    <li key={i} className="flex justify-between text-xs text-clay">
                      <span>{item.product_name || `Бараа #${item.product_id}`} × {item.quantity}</span>
                      <span className="price-tag">{formatPrice(item.price * item.quantity)}</span>
                    </li>
                  ))}
                  {Number(order.combo_discount) > 0 && (
                    <li className="flex justify-between text-xs text-rust">
                      <span>Combo хямдрал</span>
                      <span className="price-tag">-{formatPrice(order.combo_discount)}</span>
                    </li>
                  )}
                  {Number(order.qty_discount) > 0 && (
                    <li className="flex justify-between text-xs text-rust">
                      <span>Тоо ширхгийн хямдрал</span>
                      <span className="price-tag">-{formatPrice(order.qty_discount)}</span>
                    </li>
                  )}
                  {Number(order.discount) > 0 && (
                    <li className="flex justify-between text-xs text-rust">
                      <span>Хямдрал ({order.promo_code})</span>
                      <span className="price-tag">-{formatPrice(order.discount)}</span>
                    </li>
                  )}
                  {Number(order.delivery_fee) > 0 && (
                    <li className="flex justify-between text-xs text-clay">
                      <span>Хүргэлтийн төлбөр</span>
                      <span className="price-tag">{formatPrice(order.delivery_fee)}</span>
                    </li>
                  )}
                </ul>
              )}
            </div>
          ))}

          {filteredOrders.length === 0 && (
            <div className="text-center py-16 border border-rule rounded-xl bg-white">
              <p className="text-sm text-clay">
                {orders.length === 0 ? 'Захиалга алга байна' : 'Шүүлтүүрт тохирох захиалга олдсонгүй'}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
