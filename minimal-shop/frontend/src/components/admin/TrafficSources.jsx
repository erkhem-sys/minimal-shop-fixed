import { useEffect, useState } from 'react'
import { Loader2, Smartphone, Monitor, Tablet, Info } from 'lucide-react'
import api from '../../utils/api'
import { formatPrice } from '../../utils/format'
import { sourceLabel } from '../../utils/sourceLabels'
import FunnelReport from './FunnelReport'

const PERIODS = [
  { id: '7d', label: '7 хоног' },
  { id: '30d', label: '30 хоног' },
  { id: 'month', label: 'Энэ сар' },
  { id: 'all', label: 'Бүх хугацаа' },
]

const SOURCE_NOTES = {
  direct: 'Хаягийг бичиж, хадгалсан холбоосоор эсвэл чатаас',
  unknown: 'Энэ тайлан нэмэгдэхээс өмнөх захиалга',
}

const DEVICE_META = {
  mobile: { label: 'Утас', icon: Smartphone },
  desktop: { label: 'Компьютер', icon: Monitor },
  tablet: { label: 'Таблет', icon: Tablet },
}

function periodStart(id) {
  const now = new Date()
  if (id === '7d') return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6)
  if (id === '30d') return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29)
  if (id === 'month') return new Date(now.getFullYear(), now.getMonth(), 1)
  return null
}

function percent(part, whole) {
  if (!whole) return '—'
  const value = (part / whole) * 100
  if (value === 0) return '0%'
  return `${value < 10 ? value.toFixed(1) : Math.round(value)}%`
}

function StatTile({ label, value, note }) {
  return (
    <div className="bg-white border border-rule rounded-xl p-5">
      <p className="text-sm text-clay">{label}</p>
      <p className="price-tag text-2xl font-bold mt-1">{value}</p>
      {note && <p className="text-xs text-clay mt-1">{note}</p>}
    </div>
  )
}

// Admin самбар: зочид болон захиалга хаанаас (Facebook, Google, шууд г.м.) ирж байгааг харуулна.
export default function TrafficSources() {
  const [period, setPeriod] = useState('30d')
  const [report, setReport] = useState(null)
  const [funnel, setFunnel] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(false)
    const start = periodStart(period)
    const params = start ? { from: start.toISOString() } : {}
    // Funnel тайлан алдаатай байсан ч үндсэн тайлан харагдсаар байна.
    api
      .get('/visits/funnel', { params })
      .then(({ data }) => active && setFunnel(data))
      .catch(() => active && setFunnel(null))
    api
      .get('/visits/report', { params })
      .then(({ data }) => active && setReport(data))
      .catch(() => active && setError(true))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [period])

  const totals = report?.totals || { visits: 0, visitors: 0, orders: 0, revenue: 0 }
  const sources = report?.sources || []
  const maxVisitors = Math.max(0, ...sources.map((s) => s.visitors))
  const deviceTotal = (report?.devices || []).reduce((s, d) => s + d.visits, 0)

  return (
    <section className="mb-10">
      <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
        <h2 className="font-display font-bold text-lg">Хэрэглэгч хаанаас ирсэн</h2>
        <div className="inline-flex rounded-full border border-rule bg-white p-1" role="group" aria-label="Хугацаа">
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

      {error ? (
        <p className="text-sm text-rust">Тайлан татахад алдаа гарлаа.</p>
      ) : (
        <div className={loading && report ? 'opacity-60 transition-opacity' : ''}>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
            <StatTile label="Зочин" value={totals.visitors} note="Давхардаагүй хүн" />
            <StatTile label="Нийт орсон" value={totals.visits} note="Нэг хүн хэд хэдэн удаа орж болно" />
            <StatTile label="Захиалга" value={totals.orders} note={formatPrice(totals.revenue)} />
            <StatTile label="Хөрвөлт" value={percent(totals.orders, totals.visitors)} note="Зочдын хэд нь захиалсан" />
          </div>

          <FunnelReport funnel={funnel} />

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-3 bg-white border border-rule rounded-xl p-5">
              <p className="font-medium text-sm mb-4">Эх сурвалж</p>
              {loading && !report ? (
                <div className="flex items-center gap-2 text-sm text-clay">
                  <Loader2 size={15} className="animate-spin" /> Уншиж байна...
                </div>
              ) : sources.length === 0 ? (
                <p className="text-sm text-clay">Энэ хугацаанд бүртгэгдсэн зочин алга.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[420px]">
                    <thead>
                      <tr className="text-xs text-clay text-left">
                        <th className="font-normal pb-2">Хаанаас</th>
                        <th className="font-normal pb-2 text-right w-16">Зочин</th>
                        <th className="font-normal pb-2 text-right w-20">Захиалга</th>
                        <th className="font-normal pb-2 text-right w-24">Орлого</th>
                        <th className="font-normal pb-2 text-right w-16">Хөрвөлт</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sources.map((s) => {
                        const label = sourceLabel(s.source)
                        return (
                          <tr
                            key={s.source}
                            className="border-t hairline border-solid"
                            title={`${label}: ${s.visitors} зочин, ${s.orders} захиалга, ${formatPrice(s.revenue)}`}
                          >
                            <td className="py-2 pr-3">
                              <p className="line-clamp-1 font-medium">{label}</p>
                              {SOURCE_NOTES[s.source] && <p className="text-[11px] text-clay">{SOURCE_NOTES[s.source]}</p>}
                              <div className="mt-1 h-1 rounded-full bg-sand">
                                <div
                                  className="h-1 rounded-full bg-navy"
                                  style={{ width: `${maxVisitors ? Math.max(s.visitors ? 2 : 0, (s.visitors / maxVisitors) * 100) : 0}%` }}
                                />
                              </div>
                            </td>
                            <td className="py-2 text-right price-tag">{s.visitors}</td>
                            <td className="py-2 text-right price-tag">{s.orders}</td>
                            <td className="py-2 text-right price-tag">{formatPrice(s.revenue)}</td>
                            <td className="py-2 text-right price-tag">{s.visitors ? percent(s.orders, s.visitors) : '—'}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="lg:col-span-2 flex flex-col gap-4">
              <div className="bg-white border border-rule rounded-xl p-5">
                <p className="font-medium text-sm mb-3">Төхөөрөмж</p>
                {deviceTotal === 0 ? (
                  <p className="text-sm text-clay">Мэдээлэл алга.</p>
                ) : (
                  <ul className="space-y-2">
                    {report.devices.map((d) => {
                      const meta = DEVICE_META[d.device] || { label: 'Бусад', icon: Monitor }
                      const Icon = meta.icon
                      return (
                        <li key={d.device} className="flex items-center gap-2 text-sm">
                          <Icon size={15} className="text-clay" />
                          <span className="flex-1">{meta.label}</span>
                          <span className="price-tag">{percent(d.visits, deviceTotal)}</span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>

              <div className="bg-white border border-rule rounded-xl p-5">
                <p className="font-medium text-sm mb-3">Анх орсон хуудас</p>
                {(report?.pages || []).length === 0 ? (
                  <p className="text-sm text-clay">Мэдээлэл алга.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {report.pages.map((p) => (
                      <li key={p.path} className="flex items-center justify-between gap-3 text-sm">
                        <span className="truncate font-mono text-xs">{p.path === '/' ? 'Нүүр хуудас' : p.path}</span>
                        <span className="price-tag">{p.visits}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {(report?.campaigns || []).length > 0 && (
                <div className="bg-white border border-rule rounded-xl p-5">
                  <p className="font-medium text-sm mb-3">Кампанит ажил (utm_campaign)</p>
                  <ul className="space-y-1.5">
                    {report.campaigns.map((c) => (
                      <li key={c.campaign} className="flex items-center justify-between gap-3 text-sm">
                        <span className="truncate">{c.campaign}</span>
                        <span className="price-tag text-xs text-clay">
                          {c.visits} орсон · {c.orders} захиалга
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 flex gap-2.5 rounded-xl bg-navy/5 p-4 text-xs text-clay leading-relaxed">
            <Info size={15} className="text-navy shrink-0 mt-0.5" />
            <p>
              Facebook-т холбоос тавихдаа төгсгөлд нь{' '}
              <span className="font-mono text-ink">?utm_source=facebook&amp;utm_campaign=reels1</span> гэж нэмбэл аль
              нийтлэл/сурталчилгаанаас хэдэн хүн орж, хэд нь захиалсныг "Кампанит ажил" хэсэгт тусад нь харна. Жишээ:{' '}
              <span className="font-mono text-ink break-all">
                minimalheregleeshop.com/products/5?utm_source=facebook&amp;utm_campaign=grip_reels
              </span>
            </p>
          </div>
        </div>
      )}
    </section>
  )
}
