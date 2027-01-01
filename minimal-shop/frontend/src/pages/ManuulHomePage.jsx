import { useEffect, useMemo, useState } from 'react'
import { Truck, Wallet, RefreshCw } from 'lucide-react'
import api from '../utils/api'
import ProductCard from '../components/ProductCard'
import { ProductGridSkeleton, LoadError } from '../components/ProductGrid'
import { HOME_BRAND } from '../config/shop'
import { useShop } from '../hooks/useShop'
import { deliveryRules } from '../utils/delivery'
import { formatPrice } from '../utils/format'
import homeCat from '../assets/manuul-home-cat.png'

// Гэр ахуйн бараанд зориулсан тусдаа "Manuul Home" хуудас — шар өнгөтэй,
// зөвхөн HOME_BRAND.categories доторх бараа, хямдаас нь эхэлж харуулна.
const PRICE_FILTERS = [
  { id: 'all', label: 'Бүгд', max: Infinity },
  { id: '10k', label: '10,000₮ хүртэл', max: 10000 },
  { id: '20k', label: '20,000₮ хүртэл', max: 20000 },
  { id: '50k', label: '50,000₮ хүртэл', max: 50000 },
]

const GRID = 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-8 md:gap-x-5 md:gap-y-10'

// Хүргэлтийн мөр нь админы тохиргооноос (төлбөр, үнэгүй болох босго) хамаарна.
function perksFor(rules) {
  const delivery =
    rules.fee <= 0
      ? 'Хүргэлт үнэгүй'
      : rules.threshold > 0
        ? `${formatPrice(rules.threshold)}-өөс дээш хүргэлт үнэгүй`
        : `Хүргэлт ${formatPrice(rules.fee)}`
  return [
    { icon: Truck, text: delivery },
    { icon: Wallet, text: 'Хүлээж аваад төлнө' },
    { icon: RefreshCw, text: '7 хоногт буцаалт' },
  ]
}

export default function ManuulHomePage() {
  const rules = deliveryRules(useShop())
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [priceFilter, setPriceFilter] = useState('all')

  useEffect(() => {
    document.title = `${HOME_BRAND.title} — Гэр ахуйн хэрэгцээт бараа`
  }, [])

  useEffect(() => {
    let active = true
    api
      .get('/products')
      .then(({ data }) => {
        if (!active) return
        const list = (data.products || []).filter((p) => HOME_BRAND.categories.includes(p.category))
        setProducts(list)
      })
      .catch(() => active && setError(true))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [])

  // Үлдэгдэлтэй нь эхэнд, дотроо хямдаас нь.
  const sorted = useMemo(
    () =>
      [...products].sort((a, b) => (a.stock <= 0) - (b.stock <= 0) || Number(a.price) - Number(b.price)),
    [products]
  )
  const max = PRICE_FILTERS.find((f) => f.id === priceFilter)?.max ?? Infinity
  const visible = sorted.filter((p) => Number(p.price) <= max)
  // Тухайн үнийн босгод бараа байхгүй бол тэр товчийг харуулахгүй.
  const filters = PRICE_FILTERS.filter((f) => f.id === 'all' || sorted.some((p) => Number(p.price) <= f.max))

  return (
    <div>
      <section className="bg-sun">
        <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 py-7 md:py-12 flex flex-col md:flex-row items-center gap-6 md:gap-10 text-center md:text-left">
          <img src={homeCat} alt="" className="w-20 h-20 md:w-32 md:h-32 rounded-full ring-4 ring-white/40 shrink-0" />
          <div className="text-ink">
            <h1 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight leading-tight [text-wrap:balance]">
              Гэрийн ажлыг амар болгох бараа
            </h1>
            <p className="mt-3 text-sm md:text-base text-ink/80 max-w-xl">
              Өдөр бүр хэрэглэдэг, хямд, хэрэгцээтэй гэр ахуйн бараа.
            </p>
            <ul className="mt-5 flex flex-wrap justify-center md:justify-start gap-2">
              {perksFor(rules).map(({ icon: Icon, text }) => (
                <li key={text} className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1.5 text-xs font-semibold">
                  <Icon size={14} /> {text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 py-8 md:py-12">
        {filters.length > 1 && (
          <div className="flex flex-wrap gap-2 mb-6" role="group" aria-label="Үнээр шүүх">
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPriceFilter(f.id)}
                aria-pressed={priceFilter === f.id}
                className={`rounded-full px-4 py-2 text-sm font-medium border transition-colors ${
                  priceFilter === f.id ? 'bg-ink text-white border-ink' : 'bg-white border-rule hover:border-ink'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <ProductGridSkeleton count={4} className={GRID} />
        ) : error ? (
          <LoadError message="Бараа уншихад алдаа гарлаа." onRetry={() => window.location.reload()} />
        ) : visible.length === 0 ? (
          <p className="text-center text-clay py-20">Удахгүй шинэ бараа нэмэгдэнэ 🏠</p>
        ) : (
          <div className={GRID}>
            {visible.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
