import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Heart, Home, LayoutGrid, MessageCircle, ShoppingBag } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { useWishlist } from '../hooks/useWishlist'
import { logFunnelEvent } from '../utils/trafficSource'

// Худалдан авах товч доор нь бэхлэгддэг хуудсуудад хоёр мөр давхцахгүйн тулд гарахгүй.
const HIDDEN = /^\/(products\/[^/]+|combo\/|cart|checkout|order-confirmation)/

const itemClass = 'relative flex-1 min-w-0 flex flex-col items-center justify-center gap-1 text-[11px] font-medium'

function Badge({ count }) {
  if (!count) return null
  return (
    <span className="absolute top-1 left-1/2 ml-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-sun text-ink text-[10px] font-bold flex items-center justify-center">
      {count > 9 ? '9+' : count}
    </span>
  )
}

// Утасны доод цэс: гол хуудсууд эрхий хуруунд ойр. Messenger энд байгаа тул хөвдөг
// товч нь нуугдаж, бараа дардаггүй (index.css → has-tabbar).
export default function MobileTabBar({ messengerUrl }) {
  const { pathname } = useLocation()
  const { itemCount } = useCart()
  const savedCount = useWishlist().length
  const visible = !HIDDEN.test(pathname)

  useEffect(() => {
    document.body.classList.toggle('has-tabbar', visible)
    return () => document.body.classList.remove('has-tabbar')
  }, [visible])

  if (!visible) return null

  const tabs = [
    { to: '/', label: 'Нүүр', icon: Home },
    { to: '/products', label: 'Бараа', icon: LayoutGrid },
    { to: '/saved', label: 'Хадгалсан', icon: Heart, count: savedCount },
    { to: '/cart', label: 'Сагс', icon: ShoppingBag, count: itemCount },
  ]

  return (
    <nav
      aria-label="Үндсэн цэс"
      className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white border-t border-rule pb-[env(safe-area-inset-bottom)] print:hidden"
    >
      <div className="flex h-16 max-w-xl mx-auto px-1">
        {tabs.map(({ to, label, icon: Icon, count }) => {
          const active = pathname === to
          return (
            <Link key={to} to={to} aria-current={active ? 'page' : undefined} className={`${itemClass} ${active ? 'text-ink' : 'text-clay'}`}>
              <Icon size={22} strokeWidth={active ? 2.4 : 1.8} />
              {label}
              <Badge count={count} />
            </Link>
          )
        })}
        {messengerUrl && (
          <a
            href={messengerUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => logFunnelEvent('messenger')}
            className={`${itemClass} text-[#0866FF]`}
          >
            <MessageCircle size={22} strokeWidth={1.8} />
            Чат
          </a>
        )}
      </div>
    </nav>
  )
}
