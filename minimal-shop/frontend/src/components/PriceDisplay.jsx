import { formatPrice, getDiscountPercent } from '../utils/format'

const SIZES = {
  sm: { price: 'text-sm', old: 'text-xs', badge: 'text-[10px] px-1.5 py-0.5' },
  card: { price: 'text-base md:text-lg font-bold', old: 'text-xs md:text-sm', badge: '' },
  lg: { price: 'text-lg', old: 'text-sm', badge: 'text-[11px] px-2 py-0.5' },
  xl: { price: 'text-2xl', old: 'text-base', badge: 'text-xs px-2 py-1' },
  // Барааны хуудасны гол үнэ: том, хямдралын тэмдэг нь тод.
  hero: { price: 'text-3xl md:text-4xl !font-bold', old: 'text-lg', badge: 'text-sm px-3 py-1 !bg-rust !text-white' },
}

// Барааны үнэ. Хямдралтай (compare_at_price > price) бол хуучин үнийг зураастай,
// хямдралын хувийг тэмдгээр хамт харуулна. showPercent=false: хувь нь зураг дээр
// аль хэдийн байгаа үед (барааны карт) давтахгүй.
export default function PriceDisplay({ product, size = 'sm', className = '', showPercent = true }) {
  const s = SIZES[size] || SIZES.sm
  const percent = getDiscountPercent(product)

  return (
    <span className={`inline-flex items-baseline flex-wrap gap-x-2 gap-y-0.5 ${className}`}>
      <span className={`price-tag ${s.price} ${percent ? 'text-rust' : 'text-navy'}`}>
        {formatPrice(product.price)}
      </span>
      {percent > 0 && (
        <>
          <span className={`price-tag ${s.old} text-clay line-through`}>{formatPrice(product.compare_at_price)}</span>
          {showPercent && <span className={`rounded-full bg-rust-light text-rust font-semibold self-center ${s.badge}`}>
            -{percent}%{size === 'hero' && ` · ${formatPrice(product.compare_at_price - product.price)} хямд`}
          </span>}
        </>
      )}
    </span>
  )
}
