import { useEffect, useState } from 'react'
import { NavLink, Outlet, Link, useLocation } from 'react-router-dom'
import { LayoutDashboard, Package, ClipboardList, LogOut, ArrowLeft, Settings, Menu, X, FileText, Tag, Bell, BellRing, Layers, PhoneMissed, Building2, TrendingUp } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { resolveImageUrl } from '../utils/image'
import api from '../utils/api'
import ManulMark from './ManulMark'
import useNewOrderAlerts from '../hooks/useNewOrderAlerts'
import { formatPrice } from '../utils/format'

const NAV_ITEMS = [
  { to: '/admin', label: 'Хянах самбар', icon: LayoutDashboard, end: true },
  { to: '/admin/products', label: 'Бараа', icon: Package },
  { to: '/admin/orders', label: 'Захиалга', icon: ClipboardList },
  { to: '/admin/profit', label: 'Ашиг', icon: TrendingUp },
  { to: '/admin/abandoned', label: 'Дутуу захиалга', icon: PhoneMissed },
  { to: '/admin/bulk', label: 'Байгууллага', icon: Building2 },
  { to: '/admin/voucher', label: 'Падаан бичих', icon: FileText },
  { to: '/admin/promo', label: 'Промо код', icon: Tag },
  { to: '/admin/combos', label: 'Combo', icon: Layers },
  { to: '/admin/settings', label: 'Тохиргоо', icon: Settings },
]

export default function AdminLayout() {
  const { user, logout } = useAuth()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [logoImage, setLogoImage] = useState('')
  const location = useLocation()
  const { unseenCount, toast, dismissToast, permission, enableNotifications } = useNewOrderAlerts({
    onOrdersPage: location.pathname.startsWith('/admin/orders'),
  })

  // Шинэ захиалгын toast 12 секундын дараа өөрөө алга болно.
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(dismissToast, 12000)
    return () => clearTimeout(timer)
  }, [toast]) // eslint-disable-line react-hooks/exhaustive-deps

  const orderBadge = unseenCount > 0 && (
    <span className="ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-rust text-white text-[11px] font-semibold inline-flex items-center justify-center">
      {unseenCount}
    </span>
  )

  useEffect(() => {
    let active = true
    api
      .get('/settings/logo')
      .then(({ data }) => {
        if (active && data.logoImage) setLogoImage(data.logoImage)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="min-h-screen flex bg-sand">
      <aside className="w-60 bg-white border-r hairline border-solid shrink-0 hidden md:flex flex-col print:hidden">
        <div className="h-20 flex items-center px-6 border-b hairline border-solid">
          <Link to="/" className="flex items-center gap-2.5">
            {logoImage ? (
              <img src={resolveImageUrl(logoImage)} alt="Лого" className="w-9 h-9 object-contain" />
            ) : (
              <ManulMark className="w-9 h-9" />
            )}
            <span className="font-display font-bold text-sm">Админ</span>
          </Link>
        </div>

        <nav className="flex-1 px-3 py-6 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive ? 'bg-navy text-white' : 'text-ink hover:bg-sand'
                  }`
                }
              >
                <Icon size={17} />
                {item.label}
                {item.to === '/admin/orders' && orderBadge}
              </NavLink>
            )
          })}
        </nav>

        <div className="p-3 border-t hairline border-solid space-y-1">
          <NotificationToggle permission={permission} onEnable={enableNotifications} />
          <Link to="/" className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-clay hover:bg-sand">
            <ArrowLeft size={17} /> Дэлгүүр лүү буцах
          </Link>
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-clay hover:bg-sand"
          >
            <LogOut size={17} /> Гарах
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="md:hidden h-16 bg-white border-b hairline border-solid flex items-center justify-between px-5 print:hidden">
          <div className="flex items-center gap-2">
            <span className="font-display font-bold text-sm">Админ самбар</span>
            {unseenCount > 0 && (
              <Link to="/admin/orders" className="inline-flex items-center gap-1 rounded-full bg-rust text-white text-[11px] font-semibold px-2 py-0.5">
                <BellRing size={12} /> {unseenCount}
              </Link>
            )}
          </div>
          <button
            onClick={() => setMobileNavOpen((v) => !v)}
            className="w-9 h-9 inline-flex items-center justify-center rounded-full hover:bg-sand"
            aria-label="Цэс"
          >
            {mobileNavOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </header>

        {mobileNavOpen && (
          <nav className="md:hidden bg-white border-b hairline border-solid px-3 py-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileNavOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive ? 'bg-navy text-white' : 'text-ink hover:bg-sand'
                    }`
                  }
                >
                  <Icon size={17} />
                  {item.label}
                  {item.to === '/admin/orders' && orderBadge}
                </NavLink>
              )
            })}
            <NotificationToggle permission={permission} onEnable={enableNotifications} />
            <Link
              to="/"
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-clay hover:bg-sand"
            >
              <ArrowLeft size={17} /> Дэлгүүр лүү буцах
            </Link>
            <button
              onClick={logout}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-clay hover:bg-sand"
            >
              <LogOut size={17} /> Гарах
            </button>
          </nav>
        )}

        <main className="p-5 md:p-8 print:p-0">
          <Outlet />
        </main>

        {toast && (
          <div
            role="status"
            className="fixed bottom-5 right-5 left-5 sm:left-auto sm:w-80 z-50 bg-white border border-rule rounded-xl shadow-xl p-4 print:hidden"
          >
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-full bg-navy text-white flex items-center justify-center shrink-0">
                <BellRing size={17} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">
                  Шинэ захиалга #{toast.id}
                  {toast.count > 1 && <span className="text-clay font-normal"> (+{toast.count - 1})</span>}
                </p>
                <p className="text-xs text-clay truncate">
                  {toast.customerName} · {formatPrice(toast.total)}
                </p>
                <Link to="/admin/orders" onClick={dismissToast} className="inline-block text-xs font-semibold text-navy mt-1.5 hover:underline">
                  Захиалга харах →
                </Link>
              </div>
              <button onClick={dismissToast} aria-label="Хаах" className="text-clay hover:text-ink">
                <X size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// Хөтчийн мэдэгдлийг асаах товч. Асаасан бол "Мэдэгдэл асаалттай" гэж харагдана.
function NotificationToggle({ permission, onEnable }) {
  if (permission === 'unsupported') return null
  if (permission === 'granted') {
    return (
      <button
        type="button"
        onClick={onEnable}
        title="Дууг туршиж сонсох"
        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-navy hover:bg-sand"
      >
        <BellRing size={17} /> Мэдэгдэл асаалттай
      </button>
    )
  }
  return (
    <button
      type="button"
      onClick={onEnable}
      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-rust hover:bg-sand"
    >
      <Bell size={17} /> {permission === 'denied' ? 'Мэдэгдэл хаалттай' : 'Мэдэгдэл асаах'}
    </button>
  )
}
