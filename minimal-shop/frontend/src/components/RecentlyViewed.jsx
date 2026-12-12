import { useEffect, useState } from 'react'
import api from '../utils/api'
import { getRecentlyViewed } from '../utils/recentlyViewed'
import ProductCard from './ProductCard'

const SHOW_COUNT = 4

// Хэрэглэгчийн саяхан үзсэн бараанууд (одоогийн барааг хасна). Үзсэн бараа
// байхгүй бол юу ч харуулахгүй.
export default function RecentlyViewed({ excludeId, className = '' }) {
  const [products, setProducts] = useState([])

  useEffect(() => {
    const ids = getRecentlyViewed().filter((id) => id !== Number(excludeId)).slice(0, SHOW_COUNT)
    if (ids.length === 0) {
      setProducts([])
      return
    }
    let active = true
    api
      .get('/products')
      .then(({ data }) => {
        if (!active) return
        const byId = new Map((data.products || []).map((p) => [p.id, p]))
        setProducts(ids.map((id) => byId.get(id)).filter(Boolean))
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [excludeId])

  if (products.length === 0) return null

  return (
    <section className={className}>
      <p className="eyebrow mb-3"><span className="eyebrow-dot" />Таны үзсэн</p>
      <h2 className="font-display font-bold text-xl md:text-2xl mb-8">Саяхан үзсэн бараа</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  )
}
