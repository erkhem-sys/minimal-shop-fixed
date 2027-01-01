import { Heart } from 'lucide-react'
import { toggleWishlist, useWishlist } from '../hooks/useWishlist'

export default function WishlistButton({ product, className = '' }) {
  const saved = useWishlist().includes(product.id)
  return (
    <button
      type="button"
      onClick={() => toggleWishlist(product.id)}
      aria-pressed={saved}
      aria-label={`${product.name} — ${saved ? 'хадгалснаас хасах' : 'хадгалах'}`}
      title={saved ? 'Хадгалснаас хасах' : 'Хадгалах'}
      className={`w-10 h-10 rounded-full bg-white/90 flex items-center justify-center hover:bg-white transition active:scale-90 ${className}`}
    >
      <Heart size={18} className={saved ? 'fill-rust text-rust' : 'text-ink'} />
    </button>
  )
}
