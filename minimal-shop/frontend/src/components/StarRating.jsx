import { Star } from 'lucide-react'

// interactive=false үед зөвхөн харуулна (жишээ нь карт дээрх дундаж үнэлгээ).
// interactive=true үед дарж болдог сонголт болно (сэтгэгдэл бичих маягт).
export default function StarRating({ value, size = 14, interactive = false, onChange }) {
  return (
    <div className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) =>
        interactive ? (
          <button key={n} type="button" onClick={() => onChange(n)} aria-label={`${n} од`}>
            <Star size={size} className={n <= value ? 'fill-navy text-navy' : 'fill-none text-rule'} />
          </button>
        ) : (
          <Star
            key={n}
            size={size}
            className={n <= Math.round(value) ? 'fill-navy text-navy' : 'fill-none text-rule'}
          />
        )
      )}
    </div>
  )
}
