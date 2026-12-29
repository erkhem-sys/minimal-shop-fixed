import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Phone, Check, Trash2, Building2, ExternalLink } from 'lucide-react'
import api from '../../utils/api'
import { formatPrice } from '../../utils/format'

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleString('mn-MN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

// Байгууллагын (олноор) захиалгын хүсэлтүүд: залгаж үнэ тохироод,
// тохирсон бол "Захиалга нэмэх"-ээр гараар бүртгэнэ.
export default function AdminBulkPage() {
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    api
      .get('/orders/bulk')
      .then(({ data }) => setList(data.inquiries || []))
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [])

  async function toggleContacted(item) {
    setBusyId(item.id)
    try {
      const { data } = await api.put(`/orders/bulk/${item.id}`, { contacted: !item.contacted_at })
      setList((prev) => prev.map((x) => (x.id === item.id ? { ...x, contacted_at: data.contacted_at } : x)))
    } catch {
      window.alert('Хадгалахад алдаа гарлаа.')
    } finally {
      setBusyId(null)
    }
  }

  async function remove(item) {
    if (!window.confirm(`${item.company || item.phone} хүсэлтийг устгах уу?`)) return
    setBusyId(item.id)
    try {
      await api.delete(`/orders/bulk/${item.id}`)
      setList((prev) => prev.filter((x) => x.id !== item.id))
    } catch {
      window.alert('Устгахад алдаа гарлаа.')
    } finally {
      setBusyId(null)
    }
  }

  const waiting = list.filter((x) => !x.contacted_at).length

  return (
    <div>
      <h1 className="font-display font-bold text-2xl mb-2">Байгууллагын захиалга</h1>
      <p className="text-sm text-clay mb-4 max-w-2xl">
        Олноор (5+ ширхэг) авах хүсэлтүүд. Аль болох хурдан залгаж үнээ тохироорой — тохирсон бол
        "Захиалга нэмэх"-ээр бүртгэнэ.
      </p>
      <p className="text-sm mb-6 flex flex-wrap items-center gap-2">
        Хуваалцах холбоос:
        <a
          href="/bulk"
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono text-navy hover:underline inline-flex items-center gap-1"
        >
          {window.location.host.replace(/^www\./, '')}/bulk <ExternalLink size={12} />
        </a>
      </p>

      <div className="grid grid-cols-2 gap-3 mb-6 max-w-md">
        <div className="bg-white border border-rule rounded-xl p-4">
          <p className="text-xs text-clay">Залгах хүлээгдэж буй</p>
          <p className="price-tag text-2xl font-bold mt-1">{waiting}</p>
        </div>
        <div className="bg-white border border-rule rounded-xl p-4">
          <p className="text-xs text-clay">Нийт хүсэлт</p>
          <p className="price-tag text-2xl font-bold mt-1">{list.length}</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-clay">
          <Loader2 size={16} className="animate-spin" /> Уншиж байна...
        </div>
      ) : error ? (
        <p className="text-sm text-rust">Жагсаалт татахад алдаа гарлаа.</p>
      ) : list.length === 0 ? (
        <p className="text-sm text-clay">Одоогоор хүсэлт ирээгүй байна.</p>
      ) : (
        <ul className="space-y-3 max-w-3xl">
          {list.map((item) => {
            const stockShort = item.product_stock != null && item.quantity > item.product_stock
            return (
              <li
                key={item.id}
                className={`bg-white border rounded-xl p-4 ${item.contacted_at ? 'border-rule opacity-70' : 'border-navy/30'}`}
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <p className="font-semibold flex items-center gap-1.5">
                      <Building2 size={15} className="text-navy shrink-0" />
                      {item.company || 'Байгууллага заагаагүй'}
                      {item.contacted_at && (
                        <span className="text-[11px] font-semibold rounded-full bg-sand text-clay px-2 py-0.5">Залгасан</span>
                      )}
                    </p>
                    <p className="text-sm mt-1">
                      <a href={`tel:${item.phone}`} className="font-mono font-semibold hover:text-navy">{item.phone}</a>
                      {item.name && <span className="text-clay"> · {item.name}</span>}
                    </p>
                    <p className="text-xs text-clay mt-1">{formatDate(item.created_at)}</p>
                  </div>
                  <div className="text-right">
                    <p className="price-tag text-lg font-bold">{item.quantity} ширхэг</p>
                    {item.product_price != null && (
                      <p className="text-xs text-clay">
                        Жижиглэнгээр {formatPrice(Number(item.product_price) * item.quantity)}
                      </p>
                    )}
                  </div>
                </div>

                <p className="text-sm mt-2">
                  {item.product_id ? (
                    <Link to={`/products/${item.product_id}`} target="_blank" className="font-medium hover:text-navy">
                      {item.product_name}
                    </Link>
                  ) : (
                    <span className="text-clay">Бараа заагаагүй / хэд хэдэн бараа</span>
                  )}
                  {stockShort && (
                    <span className="ml-2 text-[11px] font-semibold rounded-full bg-rust-light text-rust px-2 py-0.5">
                      Үлдэгдэл {item.product_stock} — хүрэлцэхгүй
                    </span>
                  )}
                </p>
                {item.note && <p className="text-sm text-clay mt-1 whitespace-pre-line">"{item.note}"</p>}

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                  <a href={`tel:${item.phone}`} className="btn-primary !py-2 !px-4 text-sm">
                    <Phone size={14} /> Залгах
                  </a>
                  <button
                    onClick={() => toggleContacted(item)}
                    disabled={busyId === item.id}
                    className="btn-secondary !py-2 !px-4 text-sm"
                  >
                    <Check size={14} /> {item.contacted_at ? 'Залгаагүй болгох' : 'Залгасан'}
                  </button>
                  <Link to="/admin/orders/new" className="btn-ghost !py-2 !px-3 text-sm">
                    Захиалга нэмэх
                  </Link>
                  <button
                    onClick={() => remove(item)}
                    disabled={busyId === item.id}
                    aria-label="Устгах"
                    className="text-rust hover:bg-rust-light rounded-lg p-2"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
