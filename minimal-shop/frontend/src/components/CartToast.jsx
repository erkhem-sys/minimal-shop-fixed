import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Check, X } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { resolveImageUrl } from '../utils/image'

const VISIBLE_MS = 4000

// Бараа сагсанд ормогц гарах мэдэгдэл — нэмэгдсэн эсэх нь тодорхой болж, сагс руу
// нэг даралтаар очно. Сагс, захиалгын хуудсанд хэрэггүй тул гарахгүй.
export default function CartToast() {
  const { lastAdded, itemCount } = useCart()
  const { pathname } = useLocation()
  const [dismissedKey, setDismissedKey] = useState(null)

  useEffect(() => {
    if (!lastAdded) return undefined
    const id = setTimeout(() => setDismissedKey(lastAdded.key), VISIBLE_MS)
    return () => clearTimeout(id)
  }, [lastAdded])

  const visible =
    lastAdded && lastAdded.key !== dismissedKey && itemCount > 0 && pathname !== '/cart' && pathname !== '/checkout'

  return (
    <div
      role="status"
      className="fixed z-[70] top-[4.5rem] md:top-24 inset-x-3 sm:left-auto sm:right-6 sm:w-96 pointer-events-none print:hidden"
    >
      {visible && (
        <div
          key={lastAdded.key}
          className="toast-in pointer-events-auto flex items-center gap-3 rounded-2xl bg-white border border-rule shadow-[0_12px_40px_rgba(0,0,0,0.16)] p-3"
        >
          <span className="relative w-14 h-14 rounded-xl bg-stone shrink-0">
            <img src={resolveImageUrl(lastAdded.product.image)} alt="" className="photo" />
            <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-ink text-white flex items-center justify-center">
              <Check size={12} strokeWidth={3} />
            </span>
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-semibold">Сагсанд нэмэгдлээ</span>
            <span className="block text-xs text-clay truncate">{lastAdded.product.name}</span>
          </span>
          <Link to="/cart" className="btn-primary !px-4 !py-2.5 shrink-0">
            Сагс үзэх
          </Link>
          <button
            type="button"
            onClick={() => setDismissedKey(lastAdded.key)}
            aria-label="Хаах"
            className="w-8 h-8 -mx-1 flex items-center justify-center text-clay hover:text-ink shrink-0"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  )
}
