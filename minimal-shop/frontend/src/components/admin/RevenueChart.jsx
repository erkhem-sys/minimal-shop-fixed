import { useState } from 'react'

const MONTHS_BACK = 6
const MONTH_LABELS = [
  '1-р сар', '2-р сар', '3-р сар', '4-р сар', '5-р сар', '6-р сар',
  '7-р сар', '8-р сар', '9-р сар', '10-р сар', '11-р сар', '12-р сар',
]

function buildMonthlyRevenue(orders) {
  const now = new Date()
  const buckets = []
  for (let i = MONTHS_BACK - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    buckets.push({ year: d.getFullYear(), month: d.getMonth(), total: 0 })
  }
  for (const order of orders) {
    const d = new Date(order.created_at)
    const bucket = buckets.find((b) => b.year === d.getFullYear() && b.month === d.getMonth())
    if (bucket) bucket.total += Number(order.total)
  }
  return buckets
}

function formatCompact(value) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}сая₮`
  if (value >= 1_000) return `${Math.round(value / 1_000)}мян₮`
  return `${Math.round(value)}₮`
}

// Баганын зөвхөн дээд (өгөгдлийн төгсгөл) булан дугуй, суурь (baseline) дээрээ
// шулуун байдаг mark-ийн заавартай нийцүүлэхийн тулд rect биш, path ашиглана.
function roundedTopBarPath(x, y, w, h, r) {
  const radius = Math.min(r, h, w / 2)
  if (radius <= 0) return `M ${x} ${y + h} L ${x} ${y + h} L ${x + w} ${y + h} L ${x + w} ${y + h} Z`
  return `
    M ${x} ${y + h}
    L ${x} ${y + radius}
    Q ${x} ${y} ${x + radius} ${y}
    L ${x + w - radius} ${y}
    Q ${x + w} ${y} ${x + w} ${y + radius}
    L ${x + w} ${y + h}
    Z
  `
}

export default function RevenueChart({ orders }) {
  const [hoverIndex, setHoverIndex] = useState(null)
  const data = buildMonthlyRevenue(orders)
  const max = Math.max(...data.map((d) => d.total), 1)

  const width = 600
  const plotHeight = 130
  const bandWidth = width / data.length
  const barWidth = Math.min(24, bandWidth * 0.55)

  return (
    <div className="bg-white border border-rule rounded-xl p-5">
      <p className="text-sm font-medium mb-5">Сарын орлого (сүүлийн 6 сар)</p>

      <svg viewBox={`0 0 ${width} ${plotHeight + 36}`} className="w-full h-auto" role="img" aria-label="Сарын орлогын багана график">
        {[0, 0.5, 1].map((f) => (
          <line
            key={f}
            x1={0}
            x2={width}
            y1={plotHeight - plotHeight * f}
            y2={plotHeight - plotHeight * f}
            className="stroke-rule"
            strokeWidth={1}
          />
        ))}

        {data.map((d, i) => {
          const barHeight = max > 0 ? Math.max((d.total / max) * plotHeight, d.total > 0 ? 3 : 0) : 0
          const cx = bandWidth * i + bandWidth / 2
          const x = cx - barWidth / 2
          const y = plotHeight - barHeight
          const isHovered = hoverIndex === i

          return (
            <g
              key={i}
              onPointerEnter={() => setHoverIndex(i)}
              onPointerLeave={() => setHoverIndex(null)}
              onFocus={() => setHoverIndex(i)}
              onBlur={() => setHoverIndex(null)}
              tabIndex={0}
              role="img"
              aria-label={`${MONTH_LABELS[d.month]}: ${formatCompact(d.total)}`}
              style={{ cursor: 'pointer', outline: 'none' }}
            >
              <rect x={cx - bandWidth / 2} y={0} width={bandWidth} height={plotHeight} fill="transparent" />

              {d.total > 0 && (
                <text
                  x={cx}
                  y={y - 8}
                  textAnchor="middle"
                  className={`text-[10px] font-medium ${isHovered ? 'fill-ink' : 'fill-clay'}`}
                >
                  {formatCompact(d.total)}
                </text>
              )}

              <path
                d={roundedTopBarPath(x, y, barWidth, barHeight, 4)}
                className={`fill-navy transition-opacity ${isHovered ? 'opacity-100' : 'opacity-80'}`}
              />

              <text x={cx} y={plotHeight + 20} textAnchor="middle" className="text-[10px] fill-clay">
                {MONTH_LABELS[d.month]}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
