import { useMemo, useState } from 'react'
import { formatPrice } from '../../utils/format'

const PERIODS = [
  { id: '30d', label: '30 хоног' },
  { id: 'month', label: 'Энэ сар' },
  { id: 'year', label: 'Энэ жил' },
  { id: 'all', label: 'Бүх хугацаа' },
]

const TOP_LIMIT = 8

function periodStart(id) {
  const now = new Date()
  if (id === '30d') return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29)
  if (id === 'month') return new Date(now.getFullYear(), now.getMonth(), 1)
  if (id === 'year') return new Date(now.getFullYear(), 0, 1)
  return null
}

function buildReport(orders, period) {
  const start = periodStart(period)
  // Цуцлагдсан захиалга борлуулалтад тооцогдохгүй.
  const inPeriod = orders.filter(
    (o) => o.status !== 'cancelled' && (!start || new Date(o.created_at) >= start)
  )

  const sales = inPeriod.reduce((s, o) => s + Number(o.total), 0)
  const unpaid = inPeriod.filter((o) => !o.is_paid).reduce((s, o) => s + Number(o.total), 0)

  const byProduct = new Map()
  for (const order of inPeriod) {
    for (const item of order.items || []) {
      const key = item.product_id ?? `name:${item.product_name}`
      const row = byProduct.get(key) || { name: item.product_name || `Бараа #${item.product_id}`, qty: 0, revenue: 0 }
      row.qty += Number(item.quantity)
      row.revenue += Number(item.price) * Number(item.quantity)
      byProduct.set(key, row)
    }
  }
  const topProducts = [...byProduct.values()].sort((a, b) => b.revenue - a.revenue).slice(0, TOP_LIMIT)

  const byPromo = new Map()
  for (const order of inPeriod) {
    if (!order.promo_code) continue
    const row = byPromo.get(order.promo_code) || { code: order.promo_code, orders: 0, discount: 0, sales: 0 }
    row.orders += 1
    row.discount += Number(order.discount) || 0
    row.sales += Number(order.total)
    byPromo.set(order.promo_code, row)
  }
  const promos = [...byPromo.values()].sort((a, b) => b.orders - a.orders)

  return {
    orderCount: inPeriod.length,
    sales,
    average: inPeriod.length ? sales / inPeriod.length : 0,
    unpaid,
    topProducts,
    promos,
  }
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

export default function SalesReport({ orders }) {
  const [period, setPeriod] = useState('30d')
  const report = useMemo(() => buildReport(orders, period), [orders, period])
  const maxRevenue = report.topProducts[0]?.revenue || 0

  return (
    <section className="mb-10">
      <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
        <h2 className="font-display font-bold text-lg">Борлуулалтын тайлан</h2>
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

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        <StatTile label="Борлуулалт" value={formatPrice(report.sales)} note="Цуцлагдсанаас бусад" />
        <StatTile label="Захиалга" value={report.orderCount} />
        <StatTile label="Дундаж захиалга" value={formatPrice(Math.round(report.average))} />
        <StatTile label="Төлөгдөөгүй" value={formatPrice(report.unpaid)} note="Хүлээгдэж буй төлбөр" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3 bg-white border border-rule rounded-xl p-5">
          <p className="font-medium text-sm mb-4">Хамгийн их зарагдсан бараа</p>
          {report.topProducts.length === 0 ? (
            <p className="text-sm text-clay">Энэ хугацаанд борлуулалт алга.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-clay text-left">
                  <th className="font-normal pb-2">Бараа</th>
                  <th className="font-normal pb-2 text-right w-16">Тоо</th>
                  <th className="font-normal pb-2 text-right w-28">Орлого</th>
                </tr>
              </thead>
              <tbody>
                {report.topProducts.map((p) => (
                  <tr key={p.name} className="border-t hairline border-solid" title={`${p.name}: ${p.qty} ширхэг · ${formatPrice(p.revenue)}`}>
                    <td className="py-2 pr-3">
                      <p className="line-clamp-1">{p.name}</p>
                      <div className="mt-1 h-1 rounded-full bg-sand">
                        <div
                          className="h-1 rounded-full bg-navy"
                          style={{ width: `${maxRevenue ? Math.max(2, (p.revenue / maxRevenue) * 100) : 0}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-2 text-right price-tag">{p.qty}</td>
                    <td className="py-2 text-right price-tag">{formatPrice(p.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="lg:col-span-2 bg-white border border-rule rounded-xl p-5">
          <p className="font-medium text-sm mb-4">Промо кодын үр дүн</p>
          {report.promos.length === 0 ? (
            <p className="text-sm text-clay">Энэ хугацаанд промо код ашиглаагүй.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-clay text-left">
                  <th className="font-normal pb-2">Код</th>
                  <th className="font-normal pb-2 text-right">Захиалга</th>
                  <th className="font-normal pb-2 text-right">Хямдрал</th>
                  <th className="font-normal pb-2 text-right">Борлуулалт</th>
                </tr>
              </thead>
              <tbody>
                {report.promos.map((p) => (
                  <tr key={p.code} className="border-t hairline border-solid">
                    <td className="py-2 font-mono text-xs">{p.code}</td>
                    <td className="py-2 text-right price-tag">{p.orders}</td>
                    <td className="py-2 text-right price-tag">{formatPrice(p.discount)}</td>
                    <td className="py-2 text-right price-tag">{formatPrice(p.sales)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  )
}
