import StarRating from './StarRating'

// Дундаж үнэлгээ ба 5–1 одны задаргаа — хүн сэтгэгдэл бүрийг уншихаас өмнө эхэлж хардаг.
export default function RatingSummary({ reviews, className = '' }) {
  if (reviews.length === 0) return null
  const average = reviews.reduce((sum, r) => sum + Number(r.rating), 0) / reviews.length

  return (
    <div className={`flex items-center gap-6 rounded-2xl bg-stone p-5 ${className}`}>
      <div className="text-center shrink-0">
        <p className="font-display font-bold text-4xl leading-none">{average.toFixed(1)}</p>
        <div className="mt-2"><StarRating value={average} size={13} /></div>
        <p className="text-xs text-clay mt-1">{reviews.length} сэтгэгдэл</p>
      </div>
      <ul className="flex-1 min-w-0 space-y-1.5">
        {[5, 4, 3, 2, 1].map((star) => {
          const count = reviews.filter((r) => Number(r.rating) === star).length
          return (
            <li key={star} className="flex items-center gap-2 text-xs" aria-label={`${star} од: ${count}`}>
              <span className="w-2 tabular-nums">{star}</span>
              <span className="flex-1 h-2 rounded-full bg-white overflow-hidden">
                <span className="block h-full rounded-full bg-sun" style={{ width: `${(count / reviews.length) * 100}%` }} />
              </span>
              <span className="w-4 text-right text-clay tabular-nums">{count}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
