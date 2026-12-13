import { useEffect, useState } from 'react'
import api from '../utils/api'
import ProductCard from './ProductCard'

// Сагсны хуудас: сагсанд байгаа бараатай "хамт авдаг" бараа. Өмнөх захиалгуудад
// хамт захиалагдсан бараа эхэнд гарна (backend /products/recommendations).
export default function CartRecommendations({ productIds, className = '' }) {
  const [products, setProducts] = useState([])
  const key = [...productIds].sort((a, b) => a - b).join(',')

  useEffect(() => {
    if (!key) return
    let active = true
    api
      .get('/products/recommendations', { params: { ids: key, limit: 3 } })
      .then(({ data }) => active && setProducts(data.products || []))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [key])

  if (products.length === 0) return null

  return (
    <section className={className}>
      <p className="eyebrow mb-3"><span className="eyebrow-dot" />Санал болгох</p>
      <h2 className="font-display font-bold text-xl md:text-2xl mb-6">Хамт авбал зохимжтой</h2>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5 max-w-4xl">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  )
}
