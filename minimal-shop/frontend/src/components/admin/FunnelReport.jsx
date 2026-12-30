import { MessageCircle, TrendingDown } from 'lucide-react'
import { formatDate } from '../../utils/format'

const STEPS = [
  { key: 'visitors', label: 'Сайтад орсон' },
  { key: 'viewed', label: 'Бараа үзсэн' },
  { key: 'carted', label: 'Сагсанд нэмсэн' },
  { key: 'checkout', label: 'Захиалгын хуудас нээсэн' },
  { key: 'ordered', label: 'Захиалсан' },
]

function pct(part, whole) {
  if (!whole) return '—'
  const v = (part / whole) * 100
  return `${v < 10 && v > 0 ? v.toFixed(1) : Math.round(v)}%`
}

// Admin самбар: сайтад орсон хүмүүс аль шат дээр гарч байгааг харуулна
// (давхардаагүй хүнээр; "Захиалсан" нь цуцлагдаагүй захиалгын тоо).
export default function FunnelReport({ funnel }) {
  if (!funnel) return null

  if (!funnel.steps) {
    return (
      <div className="bg-white border border-rule rounded-xl p-5 mb-4">
        <p className="font-medium text-sm mb-1">Хаана хүмүүс гарч байна</p>
        <p className="text-sm text-clay">Мэдээлэл цуглуулж эхэлж байна. Хүмүүс бараа үзэж эхлэхээр энд харагдана.</p>
      </div>
    )
  }

  const values = STEPS.map((s) => funnel.steps[s.key] || 0)
  const top = Math.max(1, values[0])

  // Хамгийн их хүн алдсан шилжилт (өмнөх шатнаас дараагийнх руу).
  let worst = -1
  let worstLoss = 0
  for (let i = 1; i < values.length; i++) {
    const loss = values[i - 1] ? 1 - values[i] / values[i - 1] : 0
    if (values[i - 1] > 0 && loss > worstLoss) {
      worstLoss = loss
      worst = i
    }
  }

  return (
    <div className="bg-white border border-rule rounded-xl p-5 mb-4">
      <div className="flex items-baseline justify-between flex-wrap gap-2 mb-4">
        <p className="font-medium text-sm">Хаана хүмүүс гарч байна</p>
        {funnel.since && <p className="text-[11px] text-clay">{formatDate(funnel.since)}-аас хойш цуглуулж байна</p>}
      </div>

      <ol className="space-y-3">
        {STEPS.map((step, i) => {
          const value = values[i]
          const prev = i > 0 ? values[i - 1] : null
          const isWorst = i === worst
          return (
            <li key={step.key} title={`${step.label}: ${value}${prev != null ? ` (${pct(value, prev)} нь өмнөх шатнаас)` : ''}`}>
              <div className="flex items-baseline justify-between gap-3 text-sm mb-1">
                <span className={isWorst ? 'font-medium text-rust' : ''}>{step.label}</span>
                <span className="flex items-baseline gap-2">
                  {prev != null && (
                    <span className={`text-[11px] ${isWorst ? 'text-rust' : 'text-clay'}`}>
                      {prev > 0 ? `${pct(value, prev)} үлдсэн` : ''}
                    </span>
                  )}
                  <span className="price-tag font-semibold w-10 text-right">{value}</span>
                </span>
              </div>
              <div className="h-2 rounded-full bg-sand">
                <div
                  className={`h-2 rounded-full ${isWorst ? 'bg-rust' : 'bg-navy'}`}
                  style={{ width: `${value ? Math.max(1.5, (value / top) * 100) : 0}%` }}
                />
              </div>
            </li>
          )
        })}
      </ol>

      <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-[#0866FF]/5 border border-[#0866FF]/20 px-3 py-2.5 text-sm">
        <span className="flex items-center gap-2">
          <MessageCircle size={15} className="text-[#0866FF] shrink-0" />
          <span>
            Messenger-ээр бичихээр явсан
            <span className="block text-[11px] text-clay">Сайтын товч дарж чат руу орсон хүн — захиалга нь чатаар орж ирнэ</span>
          </span>
        </span>
        <span className="price-tag font-semibold">{funnel.steps.messenger || 0}</span>
      </div>

      {worst > 0 && (
        <p className="mt-4 flex gap-2 text-xs text-clay leading-relaxed">
          <TrendingDown size={14} className="text-rust shrink-0 mt-0.5" />
          <span>
            Хамгийн олон хүн <b className="text-ink">"{STEPS[worst - 1].label}"</b> →{' '}
            <b className="text-ink">"{STEPS[worst].label}"</b> шатны хооронд гарч байна (
            {values[worst - 1] - values[worst]} хүн). Энэ хэсгийг сайжруулбал захиалга хамгийн их нэмэгдэнэ.
          </span>
        </p>
      )}

      {funnel.products.length > 0 && (
        <div className="mt-5 overflow-x-auto">
          <p className="font-medium text-sm mb-2">Бараа тус бүрээр</p>
          <table className="w-full text-sm min-w-[540px]">
            <thead>
              <tr className="text-xs text-clay text-left">
                <th className="font-normal pb-2">Бараа</th>
                <th className="font-normal pb-2 text-right w-16">Үзсэн</th>
                <th className="font-normal pb-2 text-right w-16">Сагс</th>
                <th className="font-normal pb-2 text-right w-20">Messenger</th>
                <th className="font-normal pb-2 text-right w-20">Захиалга</th>
                <th className="font-normal pb-2 text-right w-24">Үзсэн → авсан</th>
              </tr>
            </thead>
            <tbody>
              {funnel.products.map((p) => (
                <tr key={p.id} className="border-t hairline border-solid">
                  <td className="py-2 pr-3">
                    <p className="line-clamp-1">{p.name}</p>
                  </td>
                  <td className="py-2 text-right price-tag">{p.views}</td>
                  <td className="py-2 text-right price-tag">{p.carts}</td>
                  <td className="py-2 text-right price-tag">{p.chats || 0}</td>
                  <td className="py-2 text-right price-tag">{p.orders}</td>
                  <td className="py-2 text-right price-tag">{p.views ? pct(p.orders, p.views) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[11px] text-clay mt-2">
            Олон хүн үзээд цөөхөн авч байгаа бараа бол үнэ, зураг эсвэл тайлбарыг нь сайжруулах хэрэгтэй.
          </p>
        </div>
      )}
    </div>
  )
}
