import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, AlertTriangle, Pencil } from 'lucide-react'
import api from '../../utils/api'
import { formatPrice } from '../../utils/format'

// Огноог хөтчийн (Улаанбаатар) цагаар YYYY-MM-DD болгоно.
function ymd(d) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function periodRange(id) {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth()
  if (id === 'today') return { from: ymd(now), to: ymd(now) }
  if (id === '7d') return { from: ymd(new Date(y, m, now.getDate() - 6)), to: ymd(now) }
  if (id === 'month') return { from: ymd(new Date(y, m, 1)), to: ymd(now) }
  if (id === 'lastMonth') return { from: ymd(new Date(y, m - 1, 1)), to: ymd(new Date(y, m, 0)) }
  if (id === 'year') return { from: ymd(new Date(y, 0, 1)), to: ymd(now) }
  return {}
}

const PERIODS = [
  { id: 'today', label: 'Өнөөдөр' },
  { id: '7d', label: '7 хоног' },
  { id: 'month', label: 'Энэ сар' },
  { id: 'lastMonth', label: 'Өмнөх сар' },
  { id: 'year', label: 'Энэ жил' },
  { id: 'all', label: 'Бүгд' },
]

function pct(value) {
  return `${Math.round(value * 100)}%`
}

function Tile({ label, value, note, strong }) {
  return (
    <div className={`border rounded-xl p-5 ${strong ? 'bg-navy text-white border-navy' : 'bg-white border-rule'}`}>
      <p className={`text-sm ${strong ? 'text-white/70' : 'text-clay'}`}>{label}</p>
      <p className="price-tag text-2xl font-bold mt-1">{value}</p>
      {note && <p className={`text-xs mt-1 ${strong ? 'text-white/70' : 'text-clay'}`}>{note}</p>}
    </div>
  )
}

export default function AdminProfitPage() {
  const [period, setPeriod] = useState('month')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(false)
    api
      .get('/orders/admin/profit', { params: periodRange(period) })
      .then(({ data }) => active && setData(data))
      .catch(() => active && setError(true))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [period])

  return (
    <div>
      <div className="flex items-center justify-between flex-wrap gap-3 mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold">Ашиг</h1>
          <p className="text-sm text-clay mt-1">Зарсан үнээс анх авсан үнийг хассан дүн</p>
        </div>
        <div className="inline-flex flex-wrap rounded-full border border-rule bg-white p-1" role="group" aria-label="Хугацаа">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id)}
              aria-pressed={period === p.id}
              className={`text-xs font-medium rounded-full px-3 py-1.5 transition-colors ${
                period === p.id ? 'bg-navy text-white' : 'text-clay hover:text-ink'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {loading && !data ? (
        <div className="flex justify-center py-16">
          <Loader2 className="animate-spin text-navy" />
        </div>
      ) : error ? (
        <p className="text-sm text-red-600">Тайлан уншихад алдаа гарлаа. Дахин оролдоно уу.</p>
      ) : (
        data && (
          <div className={loading ? 'opacity-60 transition-opacity' : ''}>
            {data.missingProducts > 0 && (
              <div className="flex gap-3 items-start bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-4 mb-5 text-sm">
                <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                <p>
                  <b>{data.missingProducts} барааны</b> анх авсан үнийг оруулаагүй байна — тэдгээрийн ашиг доорх
                  дүнд бүхлээрээ тооцогдож, ашиг бодитоос <b>их</b> харагдаж байна. Доорх хүснэгтээс "Өртөг оруулах" дээр дарж
                  нөхөөрэй.
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <Tile
                label="Борлуулалт"
                value={formatPrice(data.netRevenue)}
                note={data.discounts > 0 ? `Хямдрал −${formatPrice(data.discounts)} хассан` : `${data.orderCount} захиалга`}
              />
              <Tile label="Анх авсан үнэ (өртөг)" value={formatPrice(data.cost)} />
              <Tile label="Цэвэр ашиг" value={formatPrice(data.profit)} strong note={`${data.orderCount} захиалга`} />
              <Tile label="Ашгийн хувь" value={pct(data.margin)} note="Борлуулалтын хэдэн хувь нь ашиг" />
            </div>

            <div className="bg-white border border-rule rounded-xl p-5 overflow-x-auto">
              <p className="font-medium text-sm mb-4">Бараа тус бүрээр</p>
              {data.products.length === 0 ? (
                <p className="text-sm text-clay">Энэ хугацаанд борлуулалт алга.</p>
              ) : (
                <table className="w-full text-sm min-w-[560px]">
                  <thead>
                    <tr className="text-xs text-clay text-left">
                      <th className="font-normal pb-2">Бараа</th>
                      <th className="font-normal pb-2 text-right">Зарсан</th>
                      <th className="font-normal pb-2 text-right">Борлуулалт</th>
                      <th className="font-normal pb-2 text-right">Өртөг</th>
                      <th className="font-normal pb-2 text-right">Ашиг</th>
                      <th className="font-normal pb-2 text-right">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.products.map((p) => (
                      <tr key={`${p.productId}-${p.name}`} className="border-t hairline border-solid">
                        <td className="py-2.5 pr-3">
                          <p className="line-clamp-1">{p.name}</p>
                        </td>
                        <td className="py-2.5 text-right price-tag">{p.qty}</td>
                        <td className="py-2.5 text-right price-tag">{formatPrice(p.revenue)}</td>
                        <td className="py-2.5 text-right price-tag">{p.missingQty > 0 && p.cost === 0 ? '—' : formatPrice(p.cost)}</td>
                        <td className="py-2.5 text-right price-tag font-semibold">
                          {p.profit === null ? (
                            p.productId ? (
                              <Link
                                to={`/admin/products/${p.productId}/edit`}
                                className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline"
                              >
                                <Pencil size={12} /> Өртөг оруулах
                              </Link>
                            ) : (
                              <span className="text-xs text-clay">Бараа устсан</span>
                            )
                          ) : (
                            <span className={p.profit < 0 ? 'text-red-600' : ''}>{formatPrice(p.profit)}</span>
                          )}
                        </td>
                        <td className="py-2.5 text-right price-tag text-clay">
                          {p.profit === null || p.revenue === 0 ? '—' : pct(p.profit / p.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <p className="text-xs text-clay mt-4 leading-relaxed">
              Цуцлагдсан захиалга тооцогдохгүй. Хүргэлт, зар сурталчилгааны зардал энд ороогүй. Захиалга өгөх үеийн
              өртгөөр бодно — хожим өртгөө өөрчилсөн ч өмнөх ашиг өөрчлөгдөхгүй (өртөг оруулахаас өмнөх захиалгад
              одоогийн өртгийг ашиглана).
            </p>
          </div>
        )
      )}
    </div>
  )
}
