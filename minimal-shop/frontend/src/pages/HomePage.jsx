import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Truck, Wallet, RefreshCw, Phone, Plus, Sparkles, MousePointerClick, PhoneCall, PackageCheck } from 'lucide-react'
import api from '../utils/api'
import ProductCard from '../components/ProductCard'
import { resolveImageUrl } from '../utils/image'
import { formatPrice } from '../utils/format'
import { CATEGORIES } from '../data/products'
import { useCombos } from '../hooks/useCombos'
import Testimonials from '../components/Testimonials'
import RecentlyViewed from '../components/RecentlyViewed'
import NewYearBanner from '../components/NewYearBanner'
import { useShop } from '../hooks/useShop'
import { formatPhone, telHref } from '../config/shop'
import ProductFaq from '../components/ProductFaq'
import { ProductGridSkeleton, LoadError } from '../components/ProductGrid'
import { deliveryPromise, deliveryRules } from '../utils/delivery'

// Нүүр хуудсанд харуулах барааны тоо (онцлох нь эхэнд, дууссан нь сүүлд).
const HOME_PRODUCT_COUNT = 8

const GRID_BASE = 'grid grid-cols-2 md:grid-cols-3 gap-x-3 gap-y-8 md:gap-x-5 md:gap-y-10'

const DEFAULT_SETTINGS = {
  heroImage: '',
  heroImages: [],
  heroEyebrow: 'ЦАХИМ ДЭЛГҮҮР · УЛААНБААТАР',
  heroTitle: 'Зөв хэрэгсэл. Хялбар амьдрал.',
  heroSubtitle: 'Өдөр тутмын хэрэгцээт ухаалаг бүтээгдэхүүнүүд. Илүүц зүйлгүй — зөвхөн ашиглах л бараа.',
}

// Зочин эхний дэлгэцэндээ "яагаад эндээс авах вэ" гэдгийг шууд харах ёстой.
const BENEFITS = [
  { icon: Truck, title: 'Хүргэлт үнэгүй', delivery: true },
  { icon: Wallet, title: 'Хүлээж аваад төлнө', text: 'Урьдчилгаа төлбөргүй' },
  { icon: RefreshCw, title: '7 хоногт буцаалт', text: 'Шалгасан, баталгаатай' },
  { icon: Phone, phone: true, text: 'Асуух зүйлээ асуугаарай' },
]

export default function HomePage() {
  const shop = useShop()
  const { shopPhone } = shop
  const benefits = BENEFITS.map((b) => {
    if (b.phone) return { ...b, title: formatPhone(shopPhone), href: telHref(shopPhone) }
    if (b.delivery) return { ...b, text: deliveryPromise(deliveryRules(shop)) }
    return b
  })
  const [reloadKey, setReloadKey] = useState(0)
  const [products, setProducts] = useState([])
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let active = true
    async function fetchHome() {
      setLoading(true)
      setError(null)
      try {
        const [productsRes, settingsRes] = await Promise.all([
          api.get('/products'),
          api.get('/settings').catch(() => null),
        ])
        if (!active) return
        setProducts(productsRes.data.products || [])
        if (settingsRes?.data?.settings) {
          setSettings({ ...DEFAULT_SETTINGS, ...settingsRes.data.settings })
        }
      } catch {
        if (active) setError('Барааны жагсаалт ачааллахад алдаа гарлаа.')
      } finally {
        if (active) setLoading(false)
      }
    }
    fetchHome()
    return () => {
      active = false
    }
  }, [reloadKey])

  const productsById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])

  // Admin одоор тэмдэглэсэн бараа эхэнд. Дууссан барааг нүүрэнд харуулахгүй (зөвхөн бүх бараа
  // хуудсанд), харин бүгд дууссан бол хоосон харагдахгүйн тулд хэвээр нь үлдээнэ.
  const homeProducts = useMemo(() => {
    const available = products.some((p) => p.stock > 0) ? products.filter((p) => p.stock > 0) : products
    const inStockFirst = [...available].sort(
      (a, b) => (a.stock <= 0) - (b.stock <= 0) || (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0)
    )
    return inStockFirst.slice(0, HOME_PRODUCT_COUNT)
  }, [products])

  const categories = useMemo(
    () => CATEGORIES.filter((cat) => products.some((p) => p.category === cat.id)),
    [products]
  )
  // Том дэлгэцэнд карт хэт томрохгүй: 5 бараа бол нэг мөрөнд 5, бусад үед 4-өөр.
  const gridClass = `${GRID_BASE} ${homeProducts.length === 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`

  // Админ нүүрний зураг оруулаагүй бол дэлгүүрийн өөрийн барааны зургийг харуулна
  // (шинэ дэлгүүрт өөр дэлгүүрийн зураг харагдахаас сэргийлнэ).
  const coverProduct = products.find((p) => p.stock > 0 && p.image) || products.find((p) => p.image)
  const fallbackSlide = { src: coverProduct ? resolveImageUrl(coverProduct.image) : '', productId: coverProduct?.id || null }
  const heroSlides = settings.heroImages?.length
    ? settings.heroImages.map((slide) => {
        const rawImage = typeof slide === 'string' ? slide : slide?.image
        return {
          src: resolveImageUrl(rawImage) || fallbackSlide.src,
          productId: (typeof slide === 'object' && slide?.productId) || null,
          label: (typeof slide === 'object' && slide?.label) || '',
        }
      })
    : settings.heroImage
      ? [{ src: resolveImageUrl(settings.heroImage) || fallbackSlide.src, productId: null }]
      : [fallbackSlide]
  return (
    <div>
      {/* Hero — гарчиг, үйлдлийн товч нь эхний дэлгэцэнд; баннер дээр барааны
          нэр, үнэ харагдана. Зураг/текстийг admin → Тохиргооноос солино. */}
      <section className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 pt-6 pb-8 md:py-10 grid lg:grid-cols-[5fr_7fr] gap-6 lg:gap-14 items-center">
        <div>
          <h1 className="font-display font-extrabold text-[2.25rem] leading-[1.05] sm:text-5xl lg:text-6xl tracking-tight [text-wrap:balance]">
            {settings.heroTitle}
          </h1>
          <p className="mt-3 md:mt-5 text-[15px] md:text-lg text-clay max-w-md leading-relaxed">{settings.heroSubtitle}</p>
          <div className="mt-5 md:mt-8 flex flex-wrap items-center gap-x-3 gap-y-1">
            <a href="#products" className="btn-primary">
              Бараа үзэх <ArrowRight size={16} />
            </a>
            <a href="#how" className="btn-ghost">
              Хэрхэн захиалах вэ?
            </a>
          </div>
        </div>
        <HeroCarousel slides={heroSlides} productsById={productsById} />
      </section>

      {/* Давуу талууд */}
      <section className="border-y hairline border-solid">
        <ul className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 py-3 sm:py-5 grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-2.5 sm:gap-x-4 sm:gap-y-4">
          {benefits.map(({ icon: Icon, title, text, href }) => {
            const body = (
              <>
                <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-sun flex items-center justify-center shrink-0">
                  <Icon size={18} className="text-ink" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-tight">{title}</span>
                  <span className="block text-[11px] sm:text-xs leading-snug text-clay mt-0.5">{text}</span>
                </span>
              </>
            )
            return (
              <li key={title}>
                {href ? (
                  <a href={href} className="flex items-center gap-2 sm:gap-3 hover:text-navy">{body}</a>
                ) : (
                  <div className="flex items-center gap-2 sm:gap-3">{body}</div>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      {/* Утсан дээр ихэнх хүн доош их гүйлгэдэггүй тул бараа баннерын дараа шууд, combo болон
          ангилал түүний дараа. */}
      <NewYearBanner />
      {/* Бараа */}
      <section id="products" className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 py-12 md:py-16 scroll-mt-24">
        <div className="flex items-center justify-between gap-3">
          <h2 className="section-title">Манай бараа</h2>
          <Link to="/products" className="btn-ghost -mr-4">
            Бүгдийг үзэх <ArrowRight size={15} />
          </Link>
        </div>
        {categories.length > 1 && (
          <nav aria-label="Ангилал" className="scroll-row gap-2 mt-4 -mx-5 px-5 md:mx-0 md:px-0">
            <Link to="/products" className="chip">Бүгд</Link>
            {categories.map((cat) => (
              <Link key={cat.id} to={`/products?category=${cat.id}`} className="chip">{cat.name}</Link>
            ))}
          </nav>
        )}

        <div className="mt-6 md:mt-8">
          {loading ? (
            <ProductGridSkeleton count={5} className={`${GRID_BASE} lg:grid-cols-5`} />
          ) : error ? (
            <LoadError message={error} onRetry={() => setReloadKey((k) => k + 1)} />
          ) : homeProducts.length === 0 ? (
            <p className="text-sm text-clay text-center py-16">Одоогоор бараа байхгүй байна.</p>
          ) : (
            <div className={gridClass}>
              {homeProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
              {/* Утсан дээр сондгой тоотой үед хоосон үлдэх нүдийг дүүргэнэ. */}
              {homeProducts.length % 2 === 1 && <Link
                to="/products"
                className="lg:hidden group rounded-2xl bg-ink text-white p-5 md:p-8 min-h-[9rem] flex flex-col justify-between hover:bg-black transition-colors"
              >
                <span className="font-display font-bold text-xl md:text-3xl leading-tight">Бүх {products.length} барааг үзэх</span>
                <span className="self-end w-11 h-11 rounded-full bg-sun text-ink flex items-center justify-center transition-transform group-hover:translate-x-1">
                  <ArrowRight size={20} />
                </span>
              </Link>}
            </div>
          )}
        </div>
      </section>

      <HowToOrder />
      <HomeCombos />
      <Testimonials />

      <div className="max-w-3xl mx-auto px-5 md:px-8 pt-12 md:pt-16 pb-4">
        <ProductFaq general />
      </div>

      <RecentlyViewed className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 pt-12 md:pt-16" />
    </div>
  )
}

// "Яаж авах вэ?" гэдэгт хариулж эргэлзээг арилгана — урьдчилгаагүй гэдгийг онцолно.
const ORDER_STEPS = [
  { icon: MousePointerClick, title: 'Захиалаа өгнө', text: 'Нэр, утас, хаягаа бичихэд л болно. Бүртгүүлэх шаардлагагүй.' },
  { icon: PhoneCall, title: 'Бид залгаж хүргэнэ', text: 'Хүргэлтийн ажилтан утсаар холбогдож, Улаанбаатарт 1–2 хоногт хүргэнэ.' },
  { icon: PackageCheck, title: 'Шалгаад төлнө', text: 'Бараагаа хүлээж аваад, шалгаад дараа нь төлнө. Урьдчилгаа байхгүй.' },
]

function HowToOrder() {
  return (
    <section id="how" className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 scroll-mt-24">
      <div className="rounded-3xl bg-stone px-5 py-7 md:px-10 md:py-10">
        <h2 className="section-title mb-6">Захиалах 3 алхам</h2>
        <ol className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
          {ORDER_STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="flex items-start gap-3.5">
              <span className="relative w-11 h-11 rounded-full bg-white flex items-center justify-center shrink-0">
                <Icon size={19} className="text-navy" />
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-navy text-white text-[11px] font-bold flex items-center justify-center">
                  {i + 1}
                </span>
              </span>
              <span className="min-w-0">
                <span className="block font-semibold leading-tight">{title}</span>
                <span className="block text-sm text-clay mt-1 leading-relaxed">{text}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

// Admin-аас үүсгэсэн combo-уудаас (хоёр бараа нь нөөцтэй) эхний гурвыг харуулна.
function HomeCombos() {
  const combos = useCombos().filter((c) => c.product_a.stock > 0 && c.product_b.stock > 0).slice(0, 3)
  if (combos.length === 0) return null

  return (
    <section id="combos" className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 pt-12 md:pt-16 scroll-mt-24">
      <h2 className="section-title mb-6">Хамт авбал хямд</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {combos.map((combo) => {
          const full = Number(combo.product_a.price) + Number(combo.product_b.price)
          return (
            <Link
              key={combo.id}
              to={`/combo/${combo.id}`}
              className="rounded-2xl border border-navy/20 bg-navy/5 p-4 hover:border-navy transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold inline-flex items-center gap-1.5">
                  <Sparkles size={15} className="text-navy" /> Combo
                </span>
                <span className="rounded-full bg-rust text-white text-[11px] font-semibold px-2.5 py-1">
                  {formatPrice(combo.discount)} хэмнэнэ
                </span>
              </div>
              <div className="mt-3 flex items-center gap-2">
                {[combo.product_a, combo.product_b].map((p, i) => (
                  <div key={p.id} className="contents">
                    {i === 1 && <Plus size={16} className="text-clay shrink-0" />}
                    <div className="flex-1 min-w-0 flex items-center gap-2">
                      <span className="w-14 h-14 rounded-lg bg-white overflow-hidden shrink-0">
                        {p.image && <img src={resolveImageUrl(p.image)} alt="" loading="lazy" className="w-full h-full object-contain" />}
                      </span>
                      <span className="text-xs font-medium leading-snug line-clamp-2">{p.name}</span>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-3 flex items-baseline gap-2">
                <span className="price-tag text-lg font-semibold text-navy">{formatPrice(full - combo.discount)}</span>
                <span className="price-tag text-sm text-clay line-through">{formatPrice(full)}</span>
              </p>
            </Link>
          )
        })}
      </div>
    </section>
  )
}

// Баннерууд — утсан дээр хуруугаар, компьютер дээр доорх зураасаар солино.
function HeroCarousel({ slides, productsById }) {
  const trackRef = useRef(null)
  const [active, setActive] = useState(0)

  function handleScroll(e) {
    const { scrollLeft, clientWidth } = e.currentTarget
    if (clientWidth) setActive(Math.round(scrollLeft / clientWidth))
  }

  function goTo(i) {
    const el = trackRef.current
    el?.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' })
  }

  return (
    <div className="min-w-0">
      <div ref={trackRef} onScroll={handleScroll} className="scroll-row snap-x snap-mandatory rounded-3xl bg-stone">
        {slides.map((slide, i) => (
          <HeroBanner key={slide.src + i} slide={slide} product={productsById.get(Number(slide.productId))} first={i === 0} />
        ))}
      </div>
      {slides.length > 1 && (
        <div className="mt-1 flex justify-center">
          {slides.map((slide, i) => (
            <button
              key={slide.src + i}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`${i + 1}-р баннер`}
              aria-current={active === i}
              className="px-1.5 h-9 flex items-center"
            >
              <span className={`block h-1.5 rounded-full transition-all ${active === i ? 'w-8 bg-ink' : 'w-4 bg-ink/20'}`} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// Нэг баннер — бараатай холбогдсон бол дарахад тэр бараа руу очиж, барааны
// нэр, үнийг харуулна. Admin-ын өгсөн шошго (label) байвал нэрийн оронд гарна.
function HeroBanner({ slide, product, first }) {
  const title = slide.label || product?.name || ''
  const className = 'relative shrink-0 w-full snap-center aspect-[4/3] lg:aspect-[16/11] flex flex-col p-4 md:p-6'
  const content = (
    <>
      <span className="flex-1 min-h-0 pb-3">
        {slide.src && (
          <img
            src={slide.src}
            alt={title || 'Барааны зураг'}
            loading={first ? 'eager' : 'lazy'}
            className="photo transition-transform duration-500 group-hover:scale-[1.03]"
          />
        )}
      </span>
      {(title || product) && (
        <span className="flex items-end justify-between gap-3">
          <span className="min-w-0">
            <span className="block font-display font-bold leading-tight text-lg md:text-2xl line-clamp-1">{title}</span>
            {product && <span className="block price-tag text-base md:text-lg mt-0.5">{formatPrice(product.price)}</span>}
          </span>
          {product && (
            <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-sun text-ink text-sm font-semibold px-4 py-2.5">
              Үзэх <ArrowRight size={15} />
            </span>
          )}
        </span>
      )}
    </>
  )

  if (!slide.productId) return <div className={className}>{content}</div>
  return (
    <Link to={`/products/${slide.productId}`} className={`group ${className}`}>
      {content}
    </Link>
  )
}
