import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Truck, Wallet, RefreshCw, Phone, Loader2, AlertCircle, Plus, Sparkles, MousePointerClick, PhoneCall, PackageCheck } from 'lucide-react'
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
import { telHref } from '../config/shop'
import ProductFaq from '../components/ProductFaq'

// Нүүр хуудсанд харуулах барааны тоо (онцлох нь эхэнд, дууссан нь сүүлд).
const HOME_PRODUCT_COUNT = 8

const DEFAULT_SETTINGS = {
  heroImage: '',
  heroImages: [],
  heroEyebrow: 'ЦАХИМ ДЭЛГҮҮР · УЛААНБААТАР',
  heroTitle: 'Зөв хэрэгсэл. Хялбар амьдрал.',
  heroSubtitle: 'Өдөр тутмын хэрэгцээт ухаалаг бүтээгдэхүүнүүд. Илүүц зүйлгүй — зөвхөн ашиглах л бараа.',
}

// Зочин эхний дэлгэцэндээ "яагаад эндээс авах вэ" гэдгийг шууд харах ёстой.
const BENEFITS = [
  { icon: Truck, title: 'Хүргэлт үнэгүй', text: 'Улаанбаатар хотод' },
  { icon: Wallet, title: 'Хүлээж аваад төлнө', text: 'Урьдчилгаа төлбөргүй' },
  { icon: RefreshCw, title: '7 хоногт буцаалт', text: 'Шалгасан, баталгаатай' },
  { icon: Phone, phone: true, text: 'Асуух зүйлээ асуугаарай' },
]

export default function HomePage() {
  const { shopPhone } = useShop()
  const benefits = BENEFITS.map((b) =>
    b.phone ? { ...b, title: `Утсаар: ${shopPhone}`, href: telHref(shopPhone) } : b
  )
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
  }, [])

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

  // Бараатай ангилал бүрт тухайн ангиллын эхний барааны зургийг ашиглана.
  const categories = useMemo(
    () =>
      CATEGORIES.map((cat) => {
        const items = products.filter((p) => p.category === cat.id)
        const cover = items.find((p) => p.stock > 0 && p.image) || items.find((p) => p.image)
        return { ...cat, count: items.length, image: cover?.image }
      }).filter((cat) => cat.count > 0),
    [products]
  )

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
  const [mainSlide, ...otherSlides] = heroSlides

  const titleWords = settings.heroTitle.trim().split(/\s+/)
  const titleLead = titleWords.slice(0, -1).join(' ')
  const titleAccent = titleWords[titleWords.length - 1]

  return (
    <div>
      {/* Hero — гарчиг, үйлдлийн товч нь эхний дэлгэцэнд; баннер дээр барааны
          нэр, үнэ харагдана. Зураг/текстийг admin → Тохиргооноос солино. */}
      <section className="relative overflow-hidden">
        <div className="blob w-[420px] h-[420px] -top-40 -right-32 opacity-60" />

        <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 pt-6 pb-8 md:py-14 relative grid lg:grid-cols-[5fr_7fr] gap-6 lg:gap-12 items-center">
          <div>
            <p className="eyebrow mb-3 md:mb-5">
              <span className="eyebrow-dot" />
              {settings.heroEyebrow}
            </p>
            <h1 className="font-display font-bold text-[2rem] leading-[1.08] sm:text-5xl lg:text-[3.25rem] uppercase tracking-tight">
              {titleLead && <>{titleLead} </>}
              <span className="text-navy">{titleAccent}</span>
            </h1>
            <p className="mt-3 md:mt-5 text-[15px] md:text-lg text-clay max-w-md leading-relaxed">{settings.heroSubtitle}</p>

            <div className="mt-5 md:mt-8 flex flex-wrap items-center gap-3">
              <a href="#products" className="btn-primary">
                Бараа үзэх <ArrowRight size={15} />
              </a>
              <Link to="/products" className="btn-secondary hidden sm:inline-flex">
                Бүх бараа
              </Link>
            </div>
            <p className="mt-4 text-xs text-clay flex items-center gap-1.5">
              <Wallet size={14} className="text-navy" /> Урьдчилгаа төлбөргүй — бараагаа хүлээж аваад төлнө
            </p>
          </div>

          <div className="space-y-3">
            <HeroBanner
              slide={mainSlide}
              product={productsById.get(Number(mainSlide.productId))}
              className="aspect-[16/10] rounded-3xl"
              large
            />
            {otherSlides.length > 0 && (
              <div className={`hidden sm:grid gap-3 ${otherSlides.length === 1 ? 'grid-cols-1' : otherSlides.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                {otherSlides.slice(0, 3).map((slide, i) => (
                  <HeroBanner
                    key={slide.src + i}
                    slide={slide}
                    product={productsById.get(Number(slide.productId))}
                    className={`${otherSlides.length === 1 ? 'aspect-[16/6]' : 'aspect-[4/3]'} rounded-2xl`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Давуу талууд */}
      <section className="border-y hairline border-solid bg-sand">
        <ul className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 py-3 sm:py-5 grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-2.5 sm:gap-x-4 sm:gap-y-4">
          {benefits.map(({ icon: Icon, title, text, href }) => {
            const body = (
              <>
                <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white flex items-center justify-center shrink-0">
                  <Icon size={18} className="text-navy" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-tight">{title}</span>
                  <span className="hidden sm:block text-xs text-clay mt-0.5">{text}</span>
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
        <div className="flex items-end justify-between mb-6 md:mb-8">
          <div>
            <p className="eyebrow mb-3"><span className="eyebrow-dot" />Онцлох бараа</p>
            <h2 className="font-display font-bold text-2xl md:text-3xl">Манай бараанууд</h2>
          </div>
          <Link to="/products" className="btn-ghost hidden sm:inline-flex">
            Бүгдийг үзэх <ArrowRight size={14} />
          </Link>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 text-sm text-clay py-16">
            <Loader2 size={18} className="animate-spin" /> Ачааллаж байна...
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 text-center py-16">
            <AlertCircle size={22} className="text-rust" />
            <p className="text-sm text-clay">{error}</p>
          </div>
        ) : homeProducts.length === 0 ? (
          <p className="text-sm text-clay text-center py-16">Одоогоор бараа байхгүй байна.</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5">
            {homeProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {!loading && !error && products.length > homeProducts.length && (
          <div className="mt-8 flex justify-center">
            <Link to="/products" className="btn-secondary">
              Бүх {products.length} барааг үзэх <ArrowRight size={14} />
            </Link>
          </div>
        )}
      </section>

      <HowToOrder />
      <HomeCombos />
      {/* Ангилал */}
      {categories.length > 1 && (
        <section className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 pt-12 md:pt-16">
          <p className="eyebrow mb-3"><span className="eyebrow-dot" />Ангилал</p>
          <h2 className="font-display font-bold text-2xl md:text-3xl mb-6">Юу хайж байна?</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/products?category=${cat.id}`}
                className="group flex items-center gap-3 rounded-2xl border border-rule bg-white p-3 hover:border-navy transition-colors"
              >
                <span className="w-14 h-14 md:w-16 md:h-16 rounded-xl bg-sand overflow-hidden shrink-0">
                  {cat.image && (
                    <img src={resolveImageUrl(cat.image)} alt="" loading="lazy" className="w-full h-full object-contain group-hover:scale-105 transition-transform" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-tight">{cat.name}</span>
                  <span className="block text-xs text-clay mt-1">{cat.count} бараа</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}


      <Testimonials />

      <div className="max-w-3xl mx-auto px-5 md:px-8 pb-12 md:pb-16">
        <ProductFaq general />
      </div>

      <RecentlyViewed className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 pb-16" />
    </div>
  )
}

// "Яаж авах вэ?" гэдэгт хариулж эргэлзээг арилгана — урьдчилгаагүй гэдгийг онцолно.
const ORDER_STEPS = [
  { icon: MousePointerClick, title: 'Захиалаа өгнө', text: 'Нэр, утас, хаягаа бичихэд л болно. Бүртгүүлэх шаардлагагүй.' },
  { icon: PhoneCall, title: 'Бид залгаж хүргэнэ', text: 'Хүргэлтийн ажилтан утсаар холбогдож, Улаанбаатарт үнэгүй хүргэнэ.' },
  { icon: PackageCheck, title: 'Шалгаад төлнө', text: 'Бараагаа хүлээж аваад, шалгаад дараа нь төлнө. Урьдчилгаа байхгүй.' },
]

function HowToOrder() {
  return (
    <section className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8">
      <div className="rounded-3xl bg-sand px-5 py-7 md:px-10 md:py-10">
        <p className="eyebrow mb-3"><span className="eyebrow-dot" />Хэрхэн захиалах вэ</p>
        <h2 className="font-display font-bold text-2xl md:text-3xl mb-6">3 алхамаар гарт тань</h2>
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
      <p className="eyebrow mb-3"><span className="eyebrow-dot" />Combo</p>
      <h2 className="font-display font-bold text-2xl md:text-3xl mb-6">Хамт авбал хямд</h2>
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

// Нэг баннер — бараатай холбогдсон бол дарахад тэр бараа руу очиж, барааны
// нэр, үнийг харуулна. Admin-ын өгсөн шошго (label) байвал нэрийн оронд гарна.
function HeroBanner({ slide, product, className = '', large = false }) {
  const title = slide.label || product?.name || ''
  const content = (
    <>
      {slide.src && <img
        src={slide.src}
        alt={product?.name || 'Барааны зураг'}
        className="absolute inset-0 z-10 w-full h-full object-contain"
      />}
      {(title || product) && (
        <>
          <span className="absolute inset-x-0 bottom-0 z-20 h-2/3 bg-gradient-to-t from-black/60 via-black/0 to-transparent pointer-events-none" />
          <span className={`absolute z-20 text-white select-none ${large ? 'bottom-4 left-4 right-4 md:bottom-6 md:left-6' : 'bottom-2 left-2.5 right-2'}`}>
            {large && title && (
              <span className="block font-display font-black uppercase leading-none tracking-tight text-xl sm:text-2xl md:text-3xl drop-shadow line-clamp-2">
                {title}
              </span>
            )}
            {product && (
              <span className={`flex items-center gap-2 ${large ? 'mt-2' : ''}`}>
                <span className={`price-tag font-semibold drop-shadow ${large ? 'text-base md:text-lg' : 'text-[11px] sm:text-sm'}`}>
                  {formatPrice(product.price)}
                </span>
                {large && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white text-ink text-xs font-semibold px-3 py-1.5">
                    Үзэх <ArrowRight size={12} />
                  </span>
                )}
              </span>
            )}
          </span>
        </>
      )}
    </>
  )

  if (!slide.productId) {
    return <div className={`relative overflow-hidden bg-sand ${className}`}>{content}</div>
  }
  return (
    <Link to={`/products/${slide.productId}`} className={`relative overflow-hidden bg-sand group block ${className}`}>
      {content}
    </Link>
  )
}
