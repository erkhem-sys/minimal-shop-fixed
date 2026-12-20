import { formatPrice } from '../utils/format'

// Барааны хуудас: "1 ширхэг / 2 ширхэг / 3 ширхэг" урамшууллын сонголт. Сонгосон
// тоо нь сагсанд нэмэх тоо болно; хямдрал сагсанд автоматаар бодогдоно.
export default function QuantityOffers({ product, value, onChange, className = '' }) {
  const unit = Number(product.price)
  const options = [{ qty: 1, price: unit }, ...(product.quantity_tiers || [])]

  return (
    <div className={className}>
      <div className="flex items-center gap-3 mb-3">
        <span className="h-px flex-1 bg-rule" />
        <span className="text-sm font-semibold italic">Олноор авбал хямд</span>
        <span className="h-px flex-1 bg-rule" />
      </div>
      <div className="space-y-2.5" role="radiogroup" aria-label="Тоо ширхэг">
        {options.map((opt, i) => {
          const full = opt.qty * unit
          const saving = full - Number(opt.price)
          const selected = value === opt.qty
          const unavailable = opt.qty > product.stock
          return (
            <button
              key={opt.qty}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={unavailable}
              onClick={() => onChange(opt.qty)}
              className={`relative w-full flex items-center gap-3 rounded-xl border-2 px-4 py-3.5 text-left transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                selected ? 'border-navy bg-navy/5' : 'border-rule hover:border-navy/40'
              }`}
            >
              {i === 1 && !unavailable && (
                <span className="absolute -top-2.5 right-4 rounded-full bg-rust text-white text-[10px] font-bold uppercase tracking-wide px-2.5 py-0.5">
                  Түгээмэл
                </span>
              )}
              <span
                className={`w-5 h-5 rounded-full border-2 shrink-0 flex items-center justify-center ${
                  selected ? 'border-navy' : 'border-rule'
                }`}
              >
                {selected && <span className="w-2.5 h-2.5 rounded-full bg-navy" />}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-semibold">{opt.qty} ширхэг</span>
                <span className="block text-xs text-clay mt-0.5">
                  {unavailable
                    ? 'Үлдэгдэл хүрэлцэхгүй'
                    : saving > 0
                      ? `Нэг нь ${formatPrice(Math.round(opt.price / opt.qty))} · ${formatPrice(saving)} хэмнэнэ`
                      : 'Энгийн үнэ'}
                </span>
              </span>
              <span className="text-right shrink-0">
                <span className="block price-tag font-semibold">{formatPrice(opt.price)}</span>
                {saving > 0 && <span className="block price-tag text-xs text-clay line-through">{formatPrice(full)}</span>}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
