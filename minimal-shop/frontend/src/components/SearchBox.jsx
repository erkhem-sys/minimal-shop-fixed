import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import api from '../utils/api'
import { CATEGORIES } from '../data/products'
import { searchProducts } from '../utils/search'
import { resolveImageUrl } from '../utils/image'
import PriceDisplay from './PriceDisplay'

const MAX_SUGGESTIONS = 5
export const categoryName = (id) => CATEGORIES.find((c) => c.id === id)?.name || ''

// Бичиж эхлэхэд тохирох барааг зураг, үнэтэй нь шууд санал болгодог хайлт.
export default function SearchBox({ autoFocus = false, onDone, className = '' }) {
  const navigate = useNavigate()
  const boxRef = useRef(null)
  const [value, setValue] = useState('')
  const [open, setOpen] = useState(false)
  const [products, setProducts] = useState(null)

  // Барааны жагсаалтыг хайлт руу ороход л татна.
  useEffect(() => {
    if (!open || products) return undefined
    let active = true
    api
      .get('/products')
      .then(({ data }) => active && setProducts(data.products || []))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [open, products])

  useEffect(() => {
    if (!open) return undefined
    const close = (e) => !boxRef.current?.contains(e.target) && setOpen(false)
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])

  const results = useMemo(
    () => (products ? searchProducts(products, value, categoryName).slice(0, MAX_SUGGESTIONS) : []),
    [products, value]
  )

  function finish() {
    setOpen(false)
    setValue('')
    onDone?.()
  }

  function handleSubmit(e) {
    e.preventDefault()
    const query = value.trim()
    if (!query) return
    navigate(`/products?search=${encodeURIComponent(query)}`)
    finish()
  }

  return (
    <form
      ref={boxRef}
      role="search"
      onSubmit={handleSubmit}
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
      className={`relative ${className}`}
    >
      <input
        type="search"
        enterKeyHint="search"
        autoFocus={autoFocus}
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setValue(e.target.value)
          setOpen(true)
        }}
        placeholder="Бараа хайх"
        aria-label="Бараа хайх"
        autoComplete="off"
        className="w-full h-11 rounded-full border border-rule bg-sand pl-4 pr-12 text-base xl:text-sm outline-none
          focus:border-navy transition-colors [&::-webkit-search-cancel-button]:hidden"
      />
      <button
        type="submit"
        aria-label="Хайх"
        className="absolute right-1 top-1 w-9 h-9 rounded-full bg-ink text-white flex items-center justify-center hover:bg-black"
      >
        <Search size={16} />
      </button>

      {open && value.trim() && products && (
        <div className="absolute z-50 right-0 top-full mt-2 w-full xl:w-96 rounded-2xl bg-white border border-rule shadow-[0_12px_40px_rgba(0,0,0,0.14)] overflow-hidden">
          {results.length === 0 ? (
            <p className="px-4 py-5 text-sm text-clay">Тохирох бараа олдсонгүй. Өөр үгээр хайгаад үзээрэй.</p>
          ) : (
            <ul className="py-1.5">
              {results.map((p) => (
                <li key={p.id}>
                  <Link to={`/products/${p.id}`} onClick={finish} className="flex items-center gap-3 px-3 py-2 hover:bg-stone focus:bg-stone">
                    <span className="w-12 h-12 rounded-lg bg-stone overflow-hidden shrink-0">
                      <img src={resolveImageUrl(p.image)} alt="" className="photo" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium truncate">{p.name}</span>
                      {p.stock > 0 ? (
                        <PriceDisplay product={p} size="sm" showPercent={false} />
                      ) : (
                        <span className="text-xs text-clay">Дууссан</span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </form>
  )
}
