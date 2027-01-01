import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Heart } from 'lucide-react'
import api from '../utils/api'
import { useWishlist } from '../hooks/useWishlist'
import ProductCard from '../components/ProductCard'
import { ProductGridSkeleton, LoadError } from '../components/ProductGrid'

const GRID = 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-8 md:gap-x-5 md:gap-y-10'

export default function SavedPage() {
  const ids = useWishlist()
  const [products, setProducts] = useState(null)
  const [error, setError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setError(false)
    api
      .get('/products')
      .then(({ data }) => active && setProducts(data.products || []))
      .catch(() => active && setError(true))
    return () => {
      active = false
    }
  }, [reloadKey])

  const saved = products ? ids.map((id) => products.find((p) => p.id === id)).filter(Boolean) : []

  return (
    <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 py-6 md:py-10">
      <h1 className="section-title mb-6 md:mb-8">Хадгалсан бараа</h1>
      {ids.length > 0 && error ? (
        <LoadError message="Бараа татахад алдаа гарлаа." onRetry={() => setReloadKey((k) => k + 1)} />
      ) : ids.length > 0 && !products ? (
        <ProductGridSkeleton count={Math.min(ids.length, 4)} className={GRID} />
      ) : saved.length === 0 ? (
        <div className="text-center py-14">
          <span className="w-16 h-16 rounded-full bg-stone flex items-center justify-center mx-auto mb-5">
            <Heart size={24} />
          </span>
          <p className="font-semibold mb-2">Хадгалсан бараа алга</p>
          <p className="text-sm text-clay mb-7">Таалагдсан барааныхаа зүрхэн дээр дарвал энд хадгалагдана.</p>
          <Link to="/products" className="btn-primary">
            Бараа үзэх <ArrowRight size={15} />
          </Link>
        </div>
      ) : (
        <div className={GRID}>
          {saved.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  )
}
