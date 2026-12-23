import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Plus, ShoppingBag, Check, Sparkles, Truck, Wallet, RotateCcw, ChevronRight, Loader2, ArrowRight } from 'lucide-react'
import api from '../utils/api'
import { useCart } from '../context/CartContext'
import { useCombos } from '../hooks/useCombos'
import { formatPrice } from '../utils/format'
import { resolveImageUrl } from '../utils/image'
import { SHIPPING_FEE } from '../utils/constants'
import { trackViewContent } from '../utils/analytics'
import ProductFaq from '../components/ProductFaq'
import MessengerOrderButton from '../components/MessengerOrderButton'

// Combo-гийн тусдаа хуудас (/combo/:id): Facebook зар шууд энд ирж, хоёр барааг
// нэг товчоор сагсална. Хямдрал сагс/checkout дээр автоматаар хасагдана.
export default function ComboPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const combos = useCombos()
  const { items, addItem } = useCart()
  const [full, setFull] = useState({})
  const [loaded, setLoaded] = useState(false)
  const [added, setAdded] = useState(false)
  const [messengerUrl, setMessengerUrl] = useState('')

  useEffect(() => {
    let active = true
    api
      .get('/settings/logo')
      .then(({ data }) => active && data.messengerUrl && setMessengerUrl(data.messengerUrl))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const combo = combos.find((c) => String(c.id) === String(id))

  // useCombos эхлээд хоосон массив буцаадаг тул жагсаалт ирэхийг хүлээнэ.
  useEffect(() => {
    const t = setTimeout(() => setLoaded(true), 4000)
    if (combos.length > 0) setLoaded(true)
    return () => clearTimeout(t)
  }, [combos.length])

  // Том зураг, бүрэн мэдээллийг барааны endpoint-оос авна.
  useEffect(() => {
    if (!combo) return
    let alive = true
    Promise.all(
      [combo.product_a_id, combo.product_b_id].map((pid) =>
        api.get(`/products/${pid}`).then(({ data }) => data.product).catch(() => null)
      )
    ).then((list) => {
      if (!alive) return
      const map = {}
      list.filter(Boolean).forEach((p) => {
        map[p.id] = p
        trackViewContent(p)
      })
      setFull(map)
    })
    return () => {
      alive = false
    }
  }, [combo])

  useEffect(() => {
    if (!combo) return
    const prev = document.title
    document.title = `Combo: ${combo.product_a.name} + ${combo.product_b.name}`
    return () => {
      document.title = prev
    }
  }, [combo])

  if (!combo) {
    if (!loaded) {
      return (
        <div className="flex justify-center py-32">
          <Loader2 size={24} className="animate-spin text-clay" />
        </div>
      )
    }
    return (
      <div className="max-w-xl mx-auto px-5 py-24 text-center">
        <h1 className="font-display font-bold text-xl mb-2">Энэ санал одоогоор идэвхгүй байна</h1>
        <p className="text-sm text-clay mb-7">Бусад бараа, саналуудаас сонгоорой.</p>
        <Link to="/products" className="btn-primary">
          Бараа үзэх <ArrowRight size={15} />
        </Link>
      </div>
    )
  }

  const products = [combo.product_a, combo.product_b].map((p) => ({ ...p, ...(full[p.id] || {}) }))
  const fullPrice = products.reduce((s, p) => s + Number(p.price), 0)
  const comboPrice = fullPrice - Number(combo.discount)
  const inStock = products.every((p) => Number(p.stock) > 0)

  // Сагсанд аль хэдийн байгаа барааг дахин нэмэхгүй (тоо нь өсөхгүй).
  const addBoth = () => {
    products.forEach((p) => {
      if (!items.some((i) => i.id === p.id)) addItem(p, 1)
    })
  }

  return (
    <div className="max-w-5xl mx-auto px-5 md:px-8 py-8 md:py-12">
      <nav className="flex items-center gap-1 text-xs text-clay mb-6">
        <Link to="/" className="hover:text-navy">Нүүр</Link>
        <ChevronRight size={12} />
        <span>Combo</span>
      </nav>

      <div className="flex items-center gap-2 flex-wrap">
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
          <Sparkles size={16} className="text-navy" /> Хамт авбал хямд
        </span>
        <span className="rounded-full bg-rust text-white text-xs font-semibold px-3 py-1">
          {formatPrice(combo.discount)} хэмнэнэ
        </span>
      </div>
      <h1 className="font-display font-bold text-2xl md:text-3xl mt-3 leading-tight">
        {products[0].name} + {products[1].name}
      </h1>

      <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-start gap-2 md:gap-4">
        {products.map((p, i) => (
          <div key={p.id} className="contents">
            {i === 1 && (
              <span className="self-center w-8 h-8 md:w-10 md:h-10 rounded-full bg-navy text-white flex items-center justify-center">
                <Plus size={18} />
              </span>
            )}
            <Link to={`/products/${p.id}`} className="group min-w-0">
              <div className="aspect-square rounded-2xl bg-sand overflow-hidden">
                {p.image && (
                  <img
                    src={resolveImageUrl(p.image)}
                    alt={p.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                )}
              </div>
              <p className="mt-2 text-sm font-medium leading-snug line-clamp-2 group-hover:text-navy">{p.name}</p>
              <p className="text-xs text-clay price-tag mt-0.5">{formatPrice(p.price)}</p>
              <p className="text-xs text-navy mt-1 inline-flex items-center gap-0.5">
                Дэлгэрэнгүй <ChevronRight size={12} />
              </p>
            </Link>
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-2xl border border-navy/20 bg-navy/5 p-5 md:p-6 max-w-xl">
        <p className="text-sm text-clay">Багцын үнэ</p>
        <p className="mt-1 flex items-baseline gap-3 flex-wrap">
          <span className="price-tag text-3xl font-bold text-navy">{formatPrice(comboPrice)}</span>
          <span className="price-tag text-base text-clay line-through">{formatPrice(fullPrice)}</span>
        </p>

        {inStock ? (
          <div className="mt-5 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => {
                addBoth()
                navigate('/checkout')
              }}
              className="btn-primary justify-center flex-1"
            >
              Багцаар захиалах <ArrowRight size={15} />
            </button>
            {added ? (
              <Link to="/cart" className="btn-secondary justify-center flex-1">
                <Check size={15} /> Сагс руу очих
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  addBoth()
                  setAdded(true)
                }}
                className="btn-secondary justify-center flex-1"
              >
                <ShoppingBag size={15} /> Сагсанд нэмэх
              </button>
            )}
          </div>
        ) : (
          <p className="mt-4 text-sm text-rust">Багцын нэг бараа одоогоор дууссан байна.</p>
        )}
        {inStock && (
          <MessengerOrderButton
            url={messengerUrl}
            text={`Сайн байна уу! "${products[0].name} + ${products[1].name}" багцыг (${formatPrice(comboPrice)}) захиалмаар байна.`}
            contentName={`Combo: ${products[0].name} + ${products[1].name}`}
            className="mt-3 w-full"
          />
        )}

        <ul className="mt-5 space-y-2 text-sm">
          <li className="flex items-center gap-2">
            <Truck size={15} className="text-navy shrink-0" />
            {SHIPPING_FEE === 0 ? 'Хүргэлт үнэгүй' : 'Хурдан хүргэлт'} · 1–2 хоногт
          </li>
          <li className="flex items-center gap-2">
            <Wallet size={15} className="text-navy shrink-0" /> Урьдчилж төлөхгүй, бараагаа шалгаад төлнө
          </li>
          <li className="flex items-center gap-2">
            <RotateCcw size={15} className="text-navy shrink-0" /> 7 хоногт буцаалт
          </li>
        </ul>
      </div>

      <ProductFaq className="mt-12 max-w-xl" />
    </div>
  )
}
