import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search, ShoppingBag, User, Menu, X } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'
import { useActiveCategories } from '../hooks/useActiveCategories'
import { resolveImageUrl } from '../utils/image'
import ManulMark from './ManulMark'
import { useShop } from '../hooks/useShop'
import { logoLines } from '../config/shop'

export default function Header({ logoImage }) {
  const { itemCount } = useCart()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const { shopName } = useShop()
  const [logoTop, logoBottom] = logoLines(shopName)
  const categories = useActiveCategories()
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchValue, setSearchValue] = useState('')

  function handleSearchSubmit(e) {
    e.preventDefault()
    if (searchValue.trim()) {
      navigate(`/products?search=${encodeURIComponent(searchValue.trim())}`)
      setMobileOpen(false)
      setSearchOpen(false)
    }
  }

  return (
    <header className="sticky top-0 z-50 bg-white">
      <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8">
        <div className="flex items-center justify-between h-20 border-b hairline border-solid">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            {logoImage ? (
              <img src={resolveImageUrl(logoImage)} alt={shopName} className="w-9 h-9 object-contain" />
            ) : (
              <ManulMark className="w-9 h-9" />
            )}
            <span className="leading-tight">
              <span className="block font-display font-bold text-sm tracking-tight">{logoTop}</span>
              {logoBottom && <span className="block text-[9px] font-medium tracking-widest text-clay">{logoBottom}</span>}
            </span>
          </Link>

          {/* Center nav — том дэлгэцэнд л. Цэс хоёр мөр болж логотой давхцахгүйн
              тулд whitespace-nowrap; "Бидний тухай", "Холбоо барих" нь footer
              болон утасны цэсэнд байна. */}
          <nav className="hidden lg:flex items-center gap-5 xl:gap-6 mx-6 text-sm font-medium text-ink/80 whitespace-nowrap">
            <Link to="/" className="hover:text-navy transition-colors">
              Нүүр
            </Link>
            <Link to="/products" className="hover:text-navy transition-colors">
              Бараа
            </Link>
            {categories.map((cat) => (
              <Link key={cat.id} to={`/products?category=${cat.id}`} className="hover:text-navy transition-colors">
                {cat.name}
              </Link>
            ))}
            <Link to="/track-order" className="hover:text-navy transition-colors">
              Захиалга хянах
            </Link>
          </nav>

          {/* Right side — search, cart, account, mirrors the dotted badge from source */}
          <div className="flex items-center gap-2">
            <form onSubmit={handleSearchSubmit} className="hidden xl:flex items-center">
              <div className="relative">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-clay" />
                <input
                  type="text"
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  placeholder="Хайх..."
                  className="w-44 rounded-full border border-rule bg-sand pl-9 pr-3 py-2 text-sm
                    outline-none focus:border-navy transition-colors"
                />
              </div>
            </form>

            <button
              onClick={() => setSearchOpen((v) => !v)}
              className="xl:hidden inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-sand transition-colors"
              aria-label="Хайх"
            >
              {searchOpen ? <X size={19} /> : <Search size={19} />}
            </button>

            <Link
              to={user ? '/profile' : '/login'}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-rule
                pl-2 pr-3.5 py-1.5 text-sm font-medium hover:border-navy transition-colors whitespace-nowrap"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-navy" />
              <User size={15} />
              <span>{user ? user.name.split(' ')[0] : 'Нэвтрэх'}</span>
            </Link>

            <Link
              to="/cart"
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-full
                hover:bg-sand transition-colors"
              aria-label="Сагс"
            >
              <ShoppingBag size={19} />
              {itemCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-navy text-white text-[10px] font-bold
                  rounded-full w-5 h-5 flex items-center justify-center">
                  {itemCount > 9 ? '9+' : itemCount}
                </span>
              )}
            </Link>

            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-sand"
              aria-label="Цэс"
            >
              {mobileOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>

        {/* Хайлтын мөр — xl-ээс доош хэмжээнд (хайлт толгой хэсэгт шууд
            харагддаггүй үед) хайх товч дарахад нээгдэнэ. */}
        {searchOpen && (
          <form onSubmit={handleSearchSubmit} className="xl:hidden pb-4">
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-clay" />
              <input
                type="text"
                autoFocus
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder="Хайх..."
                className="w-full rounded-full border border-rule bg-sand pl-9 pr-3 py-2.5 text-sm outline-none focus:border-navy transition-colors"
              />
            </div>
          </form>
        )}
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="lg:hidden border-b hairline border-solid bg-white px-5 py-4 space-y-3">
          <Link to="/" className="block py-2 text-sm font-medium" onClick={() => setMobileOpen(false)}>
            Нүүр
          </Link>
          <Link to="/products" className="block py-2 text-sm font-medium" onClick={() => setMobileOpen(false)}>
            Бараа
          </Link>
          <Link to="/track-order" className="block py-2 text-sm font-medium" onClick={() => setMobileOpen(false)}>
            Захиалга хянах
          </Link>
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/products?category=${cat.id}`}
              className="block py-2 text-sm font-medium"
              onClick={() => setMobileOpen(false)}
            >
              {cat.name}
            </Link>
          ))}
          <Link to="/about" className="block py-2 text-sm font-medium" onClick={() => setMobileOpen(false)}>
            Бидний тухай
          </Link>
          <Link to="/contact" className="block py-2 text-sm font-medium" onClick={() => setMobileOpen(false)}>
            Холбоо барих
          </Link>
          <Link
            to={user ? '/profile' : '/login'}
            className="block py-2 text-sm font-medium"
            onClick={() => setMobileOpen(false)}
          >
            {user ? 'Профайл' : 'Нэвтрэх / Бүртгүүлэх'}
          </Link>
        </div>
      )}
    </header>
  )
}
