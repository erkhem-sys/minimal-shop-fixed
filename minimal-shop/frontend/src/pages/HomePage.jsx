import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Phone, Truck, ShieldCheck, RefreshCw, Mail, Loader2, AlertCircle } from 'lucide-react'
import api from '../utils/api'
import FeaturedProductCard from '../components/FeaturedProductCard'
import { resolveImageUrl } from '../utils/image'
import heroFallback from '../assets/products/mic-poster.png'

const FEATURED_COUNT = 3

const DEFAULT_SETTINGS = {
  heroImage: '',
  heroImages: [],
  heroEyebrow: 'ЦАХИМ ДЭЛГҮҮР · УЛААНБААТАР',
  heroTitle: 'Зөв хэрэгсэл. Хялбар амьдрал.',
  heroSubtitle: 'Өдөр тутмын хэрэгцээт ухаалаг бүтээгдэхүүнүүд. Илүүц зүйлгүй — зөвхөн ашиглах л бараа.',
}

const HERO_ROTATE_MS = 4500

export default function HomePage() {
  const [featuredProducts, setFeaturedProducts] = useState([])
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [heroIndex, setHeroIndex] = useState(0)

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
        }
      })
    : settings.heroImage
      ? [{ src: resolveImageUrl(settings.heroImage) || heroFallback, productId: null }]
      : [{ src: heroFallback, productId: null }]

  // Хэд хэдэн зураг байвал тогтмол хугацаанд ээлжлэн сольж харуулна.
  useEffect(() => {
    if (heroSlides.length <= 1) return
    const timer = setInterval(() => {
      setHeroIndex((i) => (i + 1) % heroSlides.length)
    }, HERO_ROTATE_MS)
    return () => clearInterval(timer)
  }, [heroSlides.length])

  const titleWords = settings.heroTitle.trim().split(/\s+/)
  const titleLead = titleWords.slice(0, -1).join(' ')
  const titleAccent = titleWords[titleWords.length - 1]

  return (
    <div>
      {/* Hero — eyebrow, headline with accent last word, supporting copy,
          pill CTAs on the left; real product photography on the right.
          Image + copy are admin-editable via /admin/settings. */}
      <section className="relative overflow-hidden border-b hairline border-solid">
        <div className="blob w-[420px] h-[420px] -top-40 -right-32 opacity-60" />
        <div className="blob w-[280px] h-[280px] -bottom-32 -left-24 opacity-40" />

        <div className="max-w-6xl mx-auto px-5 md:px-8 py-14 md:py-24 relative grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-14 items-center">
          <div>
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
              <a href="tel:80701907" className="btn-secondary">
                <Phone size={15} />
                80701907 руу залгах
              </a>
            </div>
          </div>

          <div className="relative">
            <div className="aspect-[4/5] md:aspect-square rounded-2xl overflow-hidden bg-sand shadow-[0_20px_60px_rgba(26,26,30,0.10)] relative">
              {heroSlides.map((slide, index) => {
                const isActive = index === heroIndex % heroSlides.length
                const image = (
                  <img
                    src={slide.src}
                    alt="Manuul Gear-ийн бараа"
                    className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-700 ${
                      isActive ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                )

                if (!slide.productId) {
                  return (
                    <div key={slide.src + index} className={`absolute inset-0 ${isActive ? '' : 'pointer-events-none'}`}>
                      {image}
                    </div>
                  )
                }

                return (
                  <Link
                    key={slide.src + index}
                    to={`/products/${slide.productId}`}
                    className={`absolute inset-0 group ${isActive ? '' : 'pointer-events-none'}`}
                    tabIndex={isActive ? 0 : -1}
                    aria-hidden={!isActive}
                  >
                    {image}
                    {isActive && (
                      <span className="absolute bottom-4 right-4 bg-white/90 text-ink text-xs font-medium px-3 py-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                        Бараа үзэх →
                      </span>
                    )}
                  </Link>
                )
              })}

              {heroSlides.length > 1 && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                  {heroSlides.map((_, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => setHeroIndex(index)}
                      aria-label={`Зураг ${index + 1}`}
                      className={`w-1.5 h-1.5 rounded-full transition-colors ${
                        index === heroIndex % heroSlides.length ? 'bg-white' : 'bg-white/50'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
            <div className="hidden sm:flex absolute -bottom-5 -left-5 items-center gap-3 bg-white border border-rule rounded-xl px-4 py-3 shadow-[0_10px_30px_rgba(26,26,30,0.08)]">
              <span className="w-2 h-2 rounded-full bg-navy animate-pulse" />
              <span className="text-xs font-medium text-ink">Шууд бэлэн бараанаас</span>
            </div>
          </div>
        </div>
      </section>

      {/* Featured products — pulled live from the API */}
      <section id="featured" className="max-w-6xl mx-auto px-5 md:px-8 py-16">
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {featuredProducts.map((product) => (
              <FeaturedProductCard key={product.id} product={product} />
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

      {/* Info strip — delivery, email, returns */}
      <section className="border-t hairline border-solid bg-sand">
        <div className="max-w-6xl mx-auto px-5 md:px-8 py-8 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="flex items-center gap-3">
            <Truck size={18} className="text-navy shrink-0" />
            <div className="text-sm">
              <p className="font-medium">Хүргэлт: 6,000₮</p>
              <p className="text-clay">Хотын А бүсэд</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Mail size={18} className="text-navy shrink-0" />
            <p className="text-sm text-clay break-all">minimalheregleeshop@gmail.com</p>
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
