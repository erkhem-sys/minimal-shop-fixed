import { useState } from 'react'
import { Loader2, Truck, RefreshCw, Image as ImageIcon } from 'lucide-react'
import api from '../../utils/api'
import { formatPrice, formatDate } from '../../utils/format'

const LABELS = {
  pending: 'Жолооч хүлээгдэж байна',
  received: 'Жолооч хүлээн авсан',
  delivered: 'Хүргэгдсэн',
  cancelled: 'Цуцлагдсан',
  delayed: 'Хойшилсон',
  refund: 'Хаягаар очсон',
}
const TONES = {
  delivered: 'bg-green-50 text-green-700 border-green-200',
  cancelled: 'bg-rust-light text-rust border-rust/30',
  refund: 'bg-rust-light text-rust border-rust/30',
}

// Захиалгын карт дээрх Nexpress хэсэг: илгээх (үнийг харуулж баталгаажуулна),
// эсвэл илгээсэн бол төлөв, дугаар, баталгааны зураг.
export default function NexpressActions({ order, info, onUpdated }) {
  const [busy, setBusy] = useState('')

  if (!info?.configured) return null

  const countryside = String(order.customer_district || '').startsWith('Орон нутаг')
  const sendable = order.delivery_method !== 'pickup' && order.status !== 'cancelled' && !countryside

  const send = async () => {
    setBusy('send')
    try {
      const { data: q } = await api.post(`/nexpress/orders/${order.id}/quote`)
      const lines = [
        `Захиалга #${order.id}-ыг Nexpress-д илгээх үү? Жолооч явна.`,
        '',
        `Хүргэлтийн төлбөр (Nexpress): ${q.quote?.formatted?.total || formatPrice(q.quote?.total || 0)} · ${q.quote?.km ?? '?'} км`,
        q.approximate ? 'Байршил тэмдэглээгүй — дүүргийн төвөөр явуулна, жолооч хаягаар нь олно.' : 'Байршил: худалдан авагчийн тэмдэглэсэн цэг.',
        `Жолоочид харагдах: ${q.detail}`,
      ]
      if (!window.confirm(lines.join('\n'))) return
      const { data } = await api.post(`/nexpress/orders/${order.id}/send`)
      onUpdated(data.order)
    } catch (err) {
      window.alert(err.response?.data?.message || 'Nexpress-д илгээхэд алдаа гарлаа.')
    } finally {
      setBusy('')
    }
  }

  const refresh = async () => {
    setBusy('refresh')
    try {
      const { data } = await api.post(`/nexpress/orders/${order.id}/refresh`)
      if (data.order) onUpdated(data.order)
    } catch (err) {
      window.alert(err.response?.data?.message || 'Төлөв шинэчлэхэд алдаа гарлаа.')
    } finally {
      setBusy('')
    }
  }

  if (order.nexpress_order_id) {
    const tone = TONES[order.nexpress_status] || 'bg-sand text-ink border-rule'
    return (
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium ${tone}`}>
          <Truck size={13} /> Nexpress: {LABELS[order.nexpress_status] || order.nexpress_status || '—'}
        </span>
        <span className="text-clay">
          {order.nexpress_order_no}
          {order.nexpress_fee ? ` · ${formatPrice(order.nexpress_fee)}` : ''}
          {order.nexpress_status_at ? ` · ${formatDate(order.nexpress_status_at)}` : ''}
        </span>
        {order.nexpress_image && (
          <a href={order.nexpress_image} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-navy font-medium hover:underline">
            <ImageIcon size={13} /> Баталгааны зураг
          </a>
        )}
        <button type="button" onClick={refresh} disabled={busy === 'refresh'} className="inline-flex items-center gap-1 text-navy hover:underline disabled:opacity-50">
          {busy === 'refresh' ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />} Шинэчлэх
        </button>
      </div>
    )
  }

  if (!sendable) return null
  return (
    <button
      type="button"
      onClick={send}
      disabled={busy === 'send'}
      className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold rounded-full border border-navy text-navy px-3 py-1.5 hover:bg-navy hover:text-white transition-colors disabled:opacity-50"
    >
      {busy === 'send' ? <Loader2 size={13} className="animate-spin" /> : <Truck size={13} />}
      Nexpress рүү илгээх
    </button>
  )
}
