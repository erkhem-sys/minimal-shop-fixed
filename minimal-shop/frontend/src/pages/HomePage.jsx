import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Truck, ShieldCheck, RefreshCw, Mail, Loader2, AlertCircle } from 'lucide-react'
import api from '../utils/api'
import ProductCard from '../components/ProductCard'
import { resolveImageUrl } from '../utils/image'
import heroFallback from '../assets/products/mic-poster.png'
import Testimonials from '../components/Testimonials'
import RecentlyViewed from '../components/RecentlyViewed'

const FEATURED_COUNT = 3

const DEFAULT_SETTINGS = {
  heroImage: '',
  heroImages: [],
  heroEyebrow: 'ЦАХИМ ДЭЛГҮҮР · УЛААНБААТАР',
  heroTitle: 'Зөв хэрэгсэл. Хялбар амьдрал.',
  heroSubtitle: 'Өдөр тутмын хэрэгцээт ухаалаг бүтээгдэхүүнүүд. Илүүц зүйлгүй — зөвхөн ашиглах л бараа.',
}

export default function HomePage() {
  const [featuredProducts, setFeaturedProducts] = useState([])
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Admin "Бараа" хуудаснаас одоор тэмдэглэсэн бараануудыг онцолж харуулна.
  // Хэрэв admin хараахан юу ч сонгоогүй бол (жишээ нь анхны ашиглалт) хамгийн
  // сүүлд нэмэгдсэн бараагаар нөхнө — ингэснээр нүүр хуудас хэзээ ч хоосон
  // харагдахгүй. Hero зураг/текстийг ч мөн admin-ийн "Нүүр хуудас" тохиргооноос уншина.
  useEffect(() => {
    let active = true

    async function fetchHome() {
      setLoading(true)
      setError(null)
      try {
        const [featuredRes, settingsRes] = await Promise.all([
          api.get('/products', { params: { featured: true } }),
          api.get('/settings').catch(() => null),
        ])
        if (!active) return

        let products = featuredRes.data.products || []
        if (products.length === 0) {
          const allRes = await api.get('/products')
          if (!active) return
          products = allRes.data.products || []
        }
        setFeaturedProducts(products.slice(0, FEATURED_COUNT))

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

  // slide нь хуучин хэлбэрээр (зөвхөн string) ирэх боломжтой тул (жишээ нь
  // хэрэглэгчийн утсан дээр түр зуур cache-лэгдсэн хуучин хуудас) аль алиныг
  // нь зөвшөөрнө. src хэзээ ч хоосон болохгүй байхаар (өгөгдөл дутуу/буруу
  // бол ч) бэлэн зураг руу орлуулна — <img src=""> нь хоосон харагдах эрсдэлтэй.
  const heroSlides = settings.heroImages?.length
    ? settings.heroImages.map((slide) => {
        const rawImage = typeof slide === 'string' ? slide : slide?.image
        return {
          src: resolveImageUrl(rawImage) || heroFallback,
          productId: (typeof slide === 'object' && slide?.productId) || null,
          label: (typeof slide === 'object' && slide?.label) || '',
        }
      })
    : settings.heroImage
      ? [{ src: resolveImageUrl(settings.heroImage) || heroFallback, productId: null }]
      : [{ src: heroFallback, productId: null }]

  const titleWords = settings.heroTitle.trim().split(/\s+/)
  const titleLead = titleWords.slice(0, -1).join(' ')
  const titleAccent = titleWords[titleWords.length - 1]

  return (
    <div>
      {/* Hero — admin-selected product banners laid out as a grid (the first
          one larger, like a magazine cover), with the shop's tagline and
          CTAs below. Banners + copy are admin-editable via /admin/settings. */}
      <section className="relative overflow-hidden border-b hairline border-solid">
        <div className="blob w-[420px] h-[420px] -top-40 -right-32 opacity-60" />
        <div className="blob w-[280px] h-[280px] -bottom-32 -left-24 opacity-40" />

        <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 py-10 md:py-16 relative">
          {heroSlides.length === 1 ? (
            <HeroBanner slide={heroSlides[0]} className="aspect-[16/9] md:aspect-[21/9] rounded-3xl" />
          ) : heroSlides.length === 2 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
              {heroSlides.map((slide, index) => (
                <HeroBanner key={slide.src + index} slide={slide} className="aspect-[4/3] rounded-3xl" />
              ))}
            </div>
          ) : (
            <div className="space-y-3 md:space-y-4">
              <HeroBanner slide={heroSlides[0]} className="aspect-[16/9] md:aspect-[21/9] rounded-3xl" />
              {chunkSlides(heroSlides.slice(1)).map((row, rowIndex) => (
                <div key={rowIndex} className="grid grid-cols-2 gap-3 md:flex md:flex-row md:gap-4">
                  {row.map((slide, slideIndex) => {
                    const fillsLeftoverCell = row.length % 2 === 1 && slideIndex === row.length - 1
                    return (
                      <HeroBanner
                        key={slide.src + rowIndex + slideIndex}
                        slide={slide}
                        className={`aspect-[4/3] md:aspect-auto md:h-[190px] rounded-3xl md:flex-1 ${fillsLeftoverCell ? 'col-span-2' : ''}`}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          )}

          <div className="mt-10 md:mt-14 max-w-2xl">
            <p className="eyebrow mb-6">
              <span className="eyebrow-dot" />
              {settings.heroEyebrow}
            </p>

            <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-[3.25rem] leading-[1.08] uppercase tracking-tight">
              {titleLead && <>{titleLead} </>}
              <span className="text-navy">{titleAccent}</span>
            </h1>

            <p className="mt-6 text-base md:text-lg text-clay max-w-md leading-relaxed">
              {settings.heroSubtitle}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-clay">
              <div className="flex items-center gap-2">
                <Truck size={16} className="text-navy shrink-0" />
                Улаанбаатар хотод 1–2 хоногт хүргэнэ
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-navy shrink-0" />
                Баталгаатай, шалгасан бараа
              </div>
              <div className="flex items-center gap-2">
                <RefreshCw size={16} className="text-navy shrink-0" />
                7 хоногийн дотор буцаалт
              </div>
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link to="/products" className="btn-primary">
                Бараа үзэх
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Featured products — pulled live from the API */}
      <section id="featured" className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 py-16">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="eyebrow mb-3"><span className="eyebrow-dot" />Онцлох бараа</p>
            <h2 className="font-display font-bold text-2xl md:text-3xl">Хамгийн их хэрэглэгддэг</h2>
          </div>
          <Link to="/products" className="btn-ghost hidden sm:inline-flex">
            Бүгдийг үзэх <ArrowRight size={14} />
          </Link>
        </div>

        {/* Гар утсан дээр дээрх линк нуугддаг тул (зай хэмнэх зорилгоор), барааны
            доор тод товч нэмж, "Бүх бараа" хуудас руу орох боломжийг илт харуулна. */}

        {loading ? (
          <div className="flex items-center justify-center gap-2 text-sm text-clay py-16">
            <Loader2 size={18} className="animate-spin" /> Ачааллаж байна...
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 text-center py-16">
            <AlertCircle size={22} className="text-rust" />
            <p className="text-sm text-clay">{error}</p>
          </div>
        ) : featuredProducts.length === 0 ? (
          <p className="text-sm text-clay text-center py-16">Одоогоор бараа байхгүй байна.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-5">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {!loading && !error && featuredProducts.length > 0 && (
          <div className="mt-8 flex justify-center">
            <Link to="/products" className="btn-secondary">
              Бүгдийг үзэх <ArrowRight size={14} />
            </Link>
          </div>
        )}
      </section>

      <Testimonials />

      <RecentlyViewed className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 pb-16" />

      {/* Info strip — delivery, email, returns. Footer-ийн дээд зайг (mt-24) нөхөж,
          footer-тэй шууд залгана — нүүр хуудасны төгсгөлд хоосон зай үлдээхгүй. */}
      <section className="border-t hairline border-solid bg-sand -mb-24">
        <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 py-8 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="flex items-center gap-3">
            <Truck size={18} className="text-navy shrink-0" />
            <div className="text-sm">
              <p className="font-medium">Хүргэлт: Үнэгүй</p>
              <p className="text-clay">Хотын А бүсэд</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Mail size={18} className="text-navy shrink-0" />
            <p className="text-sm text-clay break-all">manuulgear@gmail.com</p>
          </div>
          <div className="flex items-center gap-3">
            <ShieldCheck size={18} className="text-navy shrink-0" />
            <div className="text-sm">
              <p className="font-medium">7 хоногийн дотор буцаалт</p>
              <p className="text-clay">Шалгасан, баталгаатай бараа</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

// Эхний (том) зургийн дараах жижиг зургуудыг мөрүүд болгон хуваана — мөр бүрт
// хамгийн ихдээ 4 орно. Мөр бүрийг flexbox-оор (grid биш) зурдаг тул сүүлийн
// мөр дутуу байсан ч (жишээ нь ганцхан зураг үлдсэн) хоосон зай гарахгүй,
// байгаа зургууд үргэлж мөрийг бүтнээр дүүргэнэ.
function chunkSlides(slides) {
  const rows = []
  for (let i = 0; i < slides.length; i += 4) {
    rows.push(slides.slice(i, i + 4))
  }
  return rows
}

// Нэг баннер tile — тодорхой бараатай холбогдсон бол дарахад шууд тэр
// бараа руу очно, холбоогүй бол зөвхөн зураг л харагдана.
function HeroBanner({ slide, className = '' }) {
  const content = (
    <>
      <img
        src={slide.src}
        alt="Manuul Gear-ийн бараа"
        className="absolute inset-0 z-10 w-full h-full object-contain"
      />
      {slide.label && (
        <>
          <span className="absolute inset-x-0 bottom-0 z-20 h-2/3 bg-gradient-to-t from-black/55 via-black/0 to-transparent pointer-events-none" />
          <span className="absolute bottom-4 left-4 right-4 z-20 font-display font-black uppercase leading-none tracking-tight text-white text-xl sm:text-2xl md:text-3xl drop-shadow select-none">
            {slide.label}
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
      <span className="absolute bottom-3 right-3 z-20 bg-white/90 text-ink text-xs font-medium px-3 py-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
        Бараа үзэх →
      </span>
    </Link>
  )
}
