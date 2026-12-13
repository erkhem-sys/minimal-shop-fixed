import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Search } from 'lucide-react'
import api from '../utils/api'
import ManulMark from '../components/ManulMark'
import ProductCard from '../components/ProductCard'

// Байхгүй хаяг руу орсон үед (хуучин/буруу холбоос) хоосон цагаан дэлгэцийн
// оронд тайлбар болон хэдэн бараа харуулж, дэлгүүр рүү буцах замыг өгнө.
export default function NotFoundPage() {
  const [products, setProducts] = useState([])

  useEffect(() => {
    let active = true
    api
      .get('/products')
      .then(({ data }) => active && setProducts((data.products || []).filter((p) => p.stock > 0).slice(0, 4)))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 py-16 md:py-24">
      <div className="max-w-md mx-auto text-center flex flex-col items-center">
        <ManulMark className="w-16 h-16 text-ink/80" />
        <p className="price-tag text-sm text-clay mt-6">404</p>
        <h1 className="font-display font-bold text-2xl md:text-3xl mt-2">Хуудас олдсонгүй</h1>
        <p className="text-sm text-clay mt-3 leading-relaxed">
          Таны хайсан хуудас устсан, нэр нь өөрчлөгдсөн эсвэл холбоос буруу байж магадгүй.
        </p>
        <div className="flex flex-wrap justify-center gap-3 mt-8">
          <Link to="/products" className="btn-primary">
            Бараа үзэх <ArrowRight size={15} />
          </Link>
          <Link to="/" className="btn-secondary">
            Нүүр хуудас
          </Link>
        </div>
        <Link to="/track-order" className="inline-flex items-center gap-1.5 text-sm text-clay hover:text-navy mt-5">
          <Search size={14} /> Захиалгаа хянах
        </Link>
      </div>

      {products.length > 0 && (
        <section className="mt-20">
          <p className="eyebrow mb-3"><span className="eyebrow-dot" />Санал болгох</p>
          <h2 className="font-display font-bold text-xl md:text-2xl mb-6">Манай бараанууд</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
