import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search } from 'lucide-react'
import { CATEGORIES } from '../data/products'
import api from '../utils/api'
import ProductCard from '../components/ProductCard'
import { ProductGridSkeleton, LoadError } from '../components/ProductGrid'
import { searchProducts } from '../utils/search'
import { categoryName } from '../components/SearchBox'
import { useActiveCategories } from '../hooks/useActiveCategories'

const GRID = 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-8 md:gap-x-5 md:gap-y-10'

const SORT_OPTIONS = [
  { value: 'newest', label: 'Шинээр нэмэгдсэн' },
  { value: 'price-asc', label: 'Үнэ: багаас их' },
  { value: 'price-desc', label: 'Үнэ: ихээс бага' },
]

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const categories = useActiveCategories()
  const [reloadKey, setReloadKey] = useState(0)

  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const activeCategory = searchParams.get('category') || ''
  const searchQuery = searchParams.get('search') || ''
  const sortBy = searchParams.get('sort') || 'newest'

  function updateParam(key, value) {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    setSearchParams(next)
  }

  // Ангилал, эрэмбэ өөрчлөгдөх бүрт API-аас шинэчилж татна. Хайлтыг хөтөч дээр шүүнэ
  // (латин бичиглэл, алдаатай үгийг ч олно — utils/search.js).
  useEffect(() => {
    let active = true

    async function fetchProducts() {
      setLoading(true)
      setError(null)
      try {
        const params = {}
        if (activeCategory) params.category = activeCategory
        if (sortBy && sortBy !== 'newest') params.sort = sortBy

        const { data } = await api.get('/products', { params })
        if (active) setProducts(data.products || [])
      } catch {
        if (active) setError('Бараа татахад алдаа гарлаа. Дахин оролдоно уу.')
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchProducts()
    return () => {
      active = false
    }
  }, [activeCategory, sortBy, reloadKey])

  const activeCategoryName = CATEGORIES.find((c) => c.id === activeCategory)?.name

  // Дууссан барааг жагсаалтын төгсгөлд харуулна (сонгосон эрэмбэ хэвээр).
  const found = searchQuery.trim() ? searchProducts(products, searchQuery, categoryName) : products
  const sorted = [...found].sort((a, b) => (a.stock <= 0) - (b.stock <= 0))

  return (
    <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 py-6 md:py-10">
      <div className="flex items-end justify-between gap-4">
        <h1 className="section-title">{activeCategoryName || 'Бүх бараа'}</h1>
        {!loading && !error && <p className="text-sm text-clay shrink-0">{found.length} бараа</p>}
      </div>

      <div className="mt-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="scroll-row gap-2 -mx-5 px-5 md:mx-0 md:px-0" role="group" aria-label="Ангилал">
          {[{ id: '', name: 'Бүгд' }, ...categories].map((cat) => (
            <button
              key={cat.id || 'all'}
              type="button"
              onClick={() => updateParam('category', cat.id)}
              aria-pressed={activeCategory === cat.id}
              className={`chip ${activeCategory === cat.id ? 'chip-active' : ''}`}
            >
              {cat.name}
            </button>
          ))}
        </div>
        <select
          value={sortBy}
          onChange={(e) => updateParam('sort', e.target.value)}
          aria-label="Эрэмбэлэх"
          className="self-end md:self-auto h-10 text-base md:text-sm border border-rule rounded-full px-4 outline-none focus:border-navy bg-white"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      {searchQuery && (
        <p className="mt-5 flex items-center flex-wrap gap-x-3 gap-y-1 text-sm">
          <span className="inline-flex items-center gap-1.5 text-clay">
            <Search size={15} /> “{searchQuery}” хайлтын үр дүн
          </span>
          <button type="button" onClick={() => updateParam('search', '')} className="font-semibold underline underline-offset-4">
            Хайлтыг арилгах
          </button>
        </p>
      )}

      <div className="mt-6 md:mt-8">
        {loading ? (
          <ProductGridSkeleton count={8} className={GRID} />
        ) : error ? (
          <LoadError message={error} onRetry={() => setReloadKey((k) => k + 1)} />
        ) : found.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-lg font-semibold mb-2">Тохирох бараа олдсонгүй</p>
            <p className="text-sm text-clay mb-6">Өөр үгээр хайх эсвэл бүх бараагаа үзээрэй.</p>
            <button type="button" onClick={() => setSearchParams({})} className="btn-primary">Бүх бараа үзэх</button>
          </div>
        ) : (
          <div className={GRID}>
            {sorted.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
