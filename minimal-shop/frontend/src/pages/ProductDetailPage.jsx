import { useEffect, useRef, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Minus, Plus, ShoppingBag, ChevronRight, ChevronLeft, Check, Loader2, Play, Trash2, Flame, Truck, Gift, Wallet, RotateCcw, MessageCircle, Phone, PenLine, Camera, X, Eye, BadgeCheck } from 'lucide-react'
import api from '../utils/api'
import { CATEGORIES } from '../data/products'
import { formatPrice, formatDate, isLowStock } from '../utils/format'
import { resolveImageUrl } from '../utils/image'
import { getEmbeddableVideoUrl } from '../utils/video'
import { deliveryRules, computeDeliveryFee, freeDeliveryNote } from '../utils/delivery'
import { bestCost } from '../utils/pricing'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'
import ProductCard from '../components/ProductCard'
import { LoadError } from '../components/ProductGrid'
import ProductDescription from '../components/ProductDescription'
import StarRating from '../components/StarRating'
import RatingSummary from '../components/RatingSummary'
import ShareButton from '../components/ShareButton'
import WishlistButton from '../components/WishlistButton'
import PriceDisplay from '../components/PriceDisplay'
import ZoomableImage from '../components/ZoomableImage'
import ImageLightbox from '../components/ImageLightbox'
import RecentlyViewed from '../components/RecentlyViewed'
import StockAlertForm from '../components/StockAlertForm'
import ComboOffer from '../components/ComboOffer'
import QuantityOffers from '../components/QuantityOffers'
import ProductFaq from '../components/ProductFaq'
import MessengerOrderButton from '../components/MessengerOrderButton'
import { addRecentlyViewed } from '../utils/recentlyViewed'
import { trackViewContent } from '../utils/analytics'
import { logFunnelEvent } from '../utils/trafficSource'
import { compressImageFile } from '../utils/compressImage'
import { useShop } from '../hooks/useShop'
import { telHref } from '../config/shop'

const MAX_REVIEW_PHOTOS = 3

const RELATED_COUNT = 4

export default function ProductDetailPage() {
  const shop = useShop()
  const { shopName, shopPhone } = shop
  const rules = deliveryRules(shop)
  const { id } = useParams()
  const navigate = useNavigate()
  const { addItem } = useCart()
  const { user, isAdmin } = useAuth()

  const [product, setProduct] = useState(null)
  const [related, setRelated] = useState([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [quantity, setQuantity] = useState(1)
  // Сонгосон тооны дүн (тоо ширхгийн хямдралтай) ба түүнд ногдох хүргэлт — сагстай ижил дүрэм.
  const selectedTotal = product ? bestCost(product.price, quantity, product.quantity_tiers) : 0
  const deliveryFee = product ? computeDeliveryFee([product], selectedTotal, rules) : 0
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [added, setAdded] = useState(false)
  const [activeImage, setActiveImage] = useState(0)
  const [showStickyBar, setShowStickyBar] = useState(false)
  const buyButtonsRef = useRef(null)
  const swipeStart = useRef(null)

  const [reviews, setReviews] = useState([])
  const [reviewForm, setReviewForm] = useState({ rating: 0, comment: '', customerName: '' })
  const [submittingReview, setSubmittingReview] = useState(false)
  const [reviewError, setReviewError] = useState(null)
  const [showReviewForm, setShowReviewForm] = useState(false)
  const [reviewPhotos, setReviewPhotos] = useState([]) // data URL-ууд
  const [addingPhotos, setAddingPhotos] = useState(false)
  const [reviewLightbox, setReviewLightbox] = useState(null) // { images, index }
  const [messengerUrl, setMessengerUrl] = useState('')
  const [socialProof, setSocialProof] = useState(null) // { viewers7d, orders } — босгоос доош бол null

  // "N хүн үзсэн / N удаа захиалсан" — сервер зөвхөн босго давсан бодит тоог буцаана.
  useEffect(() => {
    let active = true
    setSocialProof(null)
    api
      .get(`/products/${id}/social-proof`)
      .then(({ data }) => active && setSocialProof(data))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [id])

  // "Асуух" товчинд Messenger холбоос (Admin → Тохиргоо). Хоосон бол зөвхөн утас харагдана.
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

  // Бараа болон төстэй бараануудыг API-аас татна.
  useEffect(() => {
    let active = true

    async function fetchProduct() {
      setLoading(true)
      setError(null)
      setNotFound(false)
      setQuantity(1)
      setActiveImage(0)
      setReviews([])
      setReviewForm({ rating: 0, comment: '', customerName: '' })
      setReviewError(null)

      try {
        const { data } = await api.get(`/products/${id}`)
        if (!active) return
        setProduct(data.product)
        trackViewContent(data.product)

        api
          .get(`/products/${id}/reviews`)
          .then(({ data: reviewData }) => {
            if (active) setReviews(reviewData.reviews || [])
          })
          .catch(() => {})

        // Эхлээд ижил ангиллын бараагаар, дутуу бол бусад бараагаар нөхнө.
        const categoryRes = await api.get('/products', {
          params: { category: data.product.category },
        })
        if (!active) return
        let relatedList = (categoryRes.data.products || []).filter(
          (p) => p.id !== data.product.id && p.stock > 0
        )

        if (relatedList.length < RELATED_COUNT) {
          const allRes = await api.get('/products')
          if (!active) return
          const seen = new Set(relatedList.map((p) => p.id))
          for (const p of allRes.data.products || []) {
            if (p.id === data.product.id || seen.has(p.id) || p.stock <= 0) continue
            relatedList.push(p)
            if (relatedList.length >= RELATED_COUNT) break
          }
        }

        setRelated(relatedList.slice(0, RELATED_COUNT))
      } catch (err) {
        if (!active) return
        if (err.response?.status === 404) {
          setNotFound(true)
        } else {
          setError('Бараа татахад алдаа гарлаа. Дахин оролдоно уу.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchProduct()
    return () => {
      active = false
    }
  }, [id, reloadKey])

  // "Саяхан үзсэн бараа"-нд нэмнэ.
  useEffect(() => {
    if (product?.id) addRecentlyViewed(product.id)
  }, [product?.id])

  // Хөтчийн таб дээр барааны нэрийг харуулна (хуудаснаас гарахад буцаана).
  useEffect(() => {
    if (!product?.name) return
    const previous = document.title
    document.title = `${product.name} | ${shopName}`
    return () => {
      document.title = previous
    }
  }, [product?.name])

  // Үндсэн "Сагсанд нэмэх / Шууд авах" товчнууд дэлгэцэнд харагдахгүй байх
  // үед (хуудас нээгдмэгц ч) утсан дээрх бэхлэгдсэн мөрийг харуулна.
  useEffect(() => {
    const el = buyButtonsRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => {
      setShowStickyBar(!entry.isIntersecting && product?.stock > 0)
    })
    observer.observe(el)
    return () => {
      observer.disconnect()
      setShowStickyBar(false)
    }
  }, [product?.id, loading])

  // Бэхлэгдсэн мөрөнд чат товч байгаа тул утсан дээр хөвдөг Messenger товч нуугдана (index.css).
  useEffect(() => {
    document.body.classList.toggle('has-sticky-cta', showStickyBar)
    document.body.classList.toggle('has-chat-cta', showStickyBar)
    return () => document.body.classList.remove('has-sticky-cta', 'has-chat-cta')
  }, [showStickyBar])

  if (loading) {
    return (
      <div
        className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 pt-4 pb-10 md:py-10 grid md:grid-cols-2 gap-6 md:gap-14 animate-pulse"
        role="status"
        aria-label="Бараа ачааллаж байна"
      >
        <div className="-mx-5 md:mx-0 aspect-square md:rounded-3xl bg-stone" />
        <div className="space-y-4 md:pt-6">
          <div className="h-8 w-4/5 rounded bg-stone" />
          <div className="h-10 w-2/5 rounded bg-stone" />
          <div className="h-16 rounded-xl bg-stone" />
          <div className="h-12 rounded-full bg-stone" />
        </div>
      </div>
    )
  }

  // Холболтын алдааг "олдсонгүй" гэж харуулахгүйн тулд эхэнд нь шалгана.
  if (error) {
    return <LoadError message={error} onRetry={() => setReloadKey((k) => k + 1)} />
  }

  if (notFound || !product) {
    return (
      <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 py-20 text-center">
        <p className="text-lg font-medium mb-4">Бараа олдсонгүй</p>
        <Link to="/products" className="btn-secondary">Бүх бараа үзэх</Link>
      </div>
    )
  }

  const categoryName = CATEGORIES.find((c) => c.id === product.category)?.name
  const outOfStock = product.stock <= 0
  const lowStock = isLowStock(product)

  const gallery = [product.image, ...(product.images || [])].filter(
    (img, index, arr) => img && arr.indexOf(img) === index
  )
  const activeImageUrl = resolveImageUrl(gallery[activeImage] || gallery[0])
  const videoEmbed = getEmbeddableVideoUrl(product.video)
  const hasTiers = (product.quantity_tiers || []).length > 0

  function showImage(index) {
    setActiveImage((index + gallery.length) % gallery.length)
  }

  // Утсан дээр зургийг хуруугаар хажуу тийш гүйлгэж солино.
  function handleTouchStart(e) {
    const t = e.touches[0]
    swipeStart.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
  }
  function handleTouchEnd(e) {
    const start = swipeStart.current
    swipeStart.current = null
    if (!start || gallery.length < 2) return
    const t = e.changedTouches[0]
    const dx = t.clientX - start.x
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(t.clientY - start.y)) showImage(activeImage + (dx < 0 ? 1 : -1))
  }

  function handleAddToCart() {
    addItem(product, quantity)
    setAdded(true)
    setTimeout(() => setAdded(false), 1800)
  }

  function handleBuyNow() {
    addItem(product, quantity)
    navigate('/checkout')
  }

  async function handleSubmitReview(e) {
    e.preventDefault()
    setReviewError(null)

    if (reviewForm.rating < 1) {
      setReviewError('Од үнэлгээгээ сонгоно уу.')
      return
    }
    if (!user && !reviewForm.customerName.trim()) {
      setReviewError('Нэрээ оруулна уу.')
      return
    }

    setSubmittingReview(true)
    try {
      const { data } = await api.post(`/products/${id}/reviews`, {
        rating: reviewForm.rating,
        comment: reviewForm.comment.trim(),
        customerName: reviewForm.customerName.trim(),
        images: reviewPhotos,
      })
      setReviews((prev) => [data.review, ...prev])
      setReviewForm({ rating: 0, comment: '', customerName: '' })
      setReviewPhotos([])
      setShowReviewForm(false)
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Сэтгэгдэл илгээхэд алдаа гарлаа.')
    } finally {
      setSubmittingReview(false)
    }
  }

  async function handleAddReviewPhotos(e) {
    const files = Array.from(e.target.files || []).slice(0, MAX_REVIEW_PHOTOS - reviewPhotos.length)
    e.target.value = ''
    if (files.length === 0) return
    setAddingPhotos(true)
    setReviewError(null)
    const added = []
    for (const file of files) {
      try {
        added.push(await compressImageFile(file))
      } catch {
        setReviewError('Зарим зургийг уншиж чадсангүй. JPEG/PNG зураг сонгоно уу.')
      }
    }
    setReviewPhotos((prev) => [...prev, ...added].slice(0, MAX_REVIEW_PHOTOS))
    setAddingPhotos(false)
  }

  async function handleDeleteReview(reviewId) {
    if (!window.confirm('Энэ сэтгэгдлийг устгахдаа итгэлтэй байна уу?')) return
    try {
      await api.delete(`/reviews/${reviewId}`)
      setReviews((prev) => prev.filter((r) => r.id !== reviewId))
    } catch {
      window.alert('Устгахад алдаа гарлаа.')
    }
  }

  return (
    <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 pt-4 pb-10 md:py-10">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1.5 text-xs text-clay mb-4 md:mb-8 min-w-0 [&>span]:truncate">
        <Link to="/" className="hover:text-navy">Нүүр</Link>
        <ChevronRight size={12} />
        <Link to={`/products?category=${product.category}`} className="hover:text-navy shrink-0">{categoryName || 'Бараа'}</Link>
        <ChevronRight size={12} />
        <span className="text-ink">{product.name}</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-14 items-start">
        {/* Gallery — main image with a thumbnail strip; clicking a thumbnail
            swaps the main image without a reload (per gallery UX best practice).
            Том дэлгэцэнд баруун талыг гүйлгэхэд зураг хамт харагдсаар байна. */}
        <div className="min-w-0 md:sticky md:top-24">
          {/* Утсан дээр дэлгэцийн бүх өргөнөөр; сум, цэг, хуруугаар гүйлгэж солино. */}
          <div
            className="relative -mx-5 md:mx-0 aspect-square md:rounded-3xl overflow-hidden bg-stone"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <ZoomableImage src={activeImageUrl} alt={product.name} onOpen={() => setLightboxOpen(true)} />
            <div className="absolute top-3 right-3 flex gap-2">
              <ShareButton title={product.name} />
              <WishlistButton product={product} />
            </div>
            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => showImage(activeImage - 1)}
                  aria-label="Өмнөх зураг"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/85 shadow flex items-center justify-center hover:bg-white"
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  type="button"
                  onClick={() => showImage(activeImage + 1)}
                  aria-label="Дараагийн зураг"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/85 shadow flex items-center justify-center hover:bg-white"
                >
                  <ChevronRight size={20} />
                </button>
                <div className="md:hidden absolute bottom-3 inset-x-0 flex justify-center gap-1.5 pointer-events-none">
                  {gallery.map((img, index) => (
                    <span
                      key={img + index}
                      className={`h-2 rounded-full transition-all ${activeImage === index ? 'w-5 bg-ink' : 'w-2 bg-ink/25'}`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
          {lightboxOpen && (
            <ImageLightbox
              images={gallery}
              startIndex={Math.min(activeImage, gallery.length - 1)}
              alt={product.name}
              onClose={() => setLightboxOpen(false)}
            />
          )}

          {gallery.length > 1 && (
            <div className="mt-3 hidden md:grid grid-cols-5 gap-2.5">
              {gallery.map((img, index) => (
                <button
                  key={img + index}
                  type="button"
                  onClick={() => setActiveImage(index)}
                  aria-label={`Зураг ${index + 1}`}
                  aria-current={activeImage === index}
                  className={`aspect-square rounded-xl overflow-hidden bg-stone border-2 transition-colors ${
                    activeImage === index ? 'border-navy' : 'border-transparent hover:border-rule'
                  }`}
                >
                  <img src={resolveImageUrl(img)} alt="" className="photo" />
                </button>
              ))}
            </div>
          )}

          {product.video && (
            <div className="mt-5">
              {videoEmbed ? (
                <div className="aspect-video rounded-xl overflow-hidden bg-sand">
                  <iframe
                    src={videoEmbed}
                    title={`${product.name} — бичлэг`}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <a
                  href={product.video}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-sm font-medium text-navy hover:underline"
                >
                  <Play size={15} /> Бичлэг үзэх
                </a>
              )}
            </div>
          )}
        </div>

        {/* Info */}
        <div>
          <h1 className="font-display font-bold text-2xl md:text-4xl tracking-tight leading-tight [text-wrap:balance]">
            {product.name}
          </h1>

          {product.review_count > 0 && (
            <div className="flex items-center gap-2 mt-3">
              <StarRating value={product.avg_rating} size={15} />
              <span className="text-sm text-clay">
                {product.avg_rating} ({product.review_count} сэтгэгдэл)
              </span>
            </div>
          )}

          <PriceDisplay product={product} size="hero" className="mt-4" />
          {(socialProof?.viewers7d || socialProof?.orders) && (
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
              {socialProof.orders && (
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <BadgeCheck size={16} className="text-navy" /> {socialProof.orders} удаа захиалсан
                </span>
              )}
              {socialProof.viewers7d && (
                <span className="inline-flex items-center gap-1.5 text-clay">
                  <Eye size={16} /> Сүүлийн 7 хоногт {socialProof.viewers7d} хүн үзсэн
                </span>
              )}
            </div>
          )}

          {lowStock ? (
            <div className="mt-4 flex w-fit items-center gap-2 rounded-full bg-rust-light text-rust text-sm font-semibold px-3.5 py-1.5">
              <Flame size={15} />
              Сүүлийн {product.stock} ширхэг
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-2 text-sm">
              <span className={`w-1.5 h-1.5 rounded-full ${outOfStock ? 'bg-clay' : 'bg-emerald-600'}`} />
              {outOfStock ? (
                <span className="text-clay">Үлдэгдэлгүй</span>
              ) : (
                <span className="text-clay">Бэлэн байгаа · {product.stock} ширхэг</span>
              )}
            </div>
          )}

          {outOfStock && <StockAlertForm productId={product.id} />}

          {!outOfStock && hasTiers && (
            <QuantityOffers product={product} value={quantity} onChange={setQuantity} className="mt-5" />
          )}

          {/* Quantity selector */}
          {!outOfStock && !hasTiers && (
            <div className="mt-5 flex items-center gap-4">
              <span className="text-sm font-medium">Тоо ширхэг</span>
              <div className="flex items-center border border-rule rounded-full">
                <button
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-11 h-11 flex items-center justify-center hover:text-navy"
                  aria-label="Хасах"
                >
                  <Minus size={14} />
                </button>
                <span className="w-10 text-center text-sm font-medium">{quantity}</span>
                <button
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  className="w-11 h-11 flex items-center justify-center hover:text-navy"
                  aria-label="Нэмэх"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          )}

          <div ref={buyButtonsRef} className={`mt-6 grid grid-cols-2 gap-2.5 ${outOfStock ? 'hidden' : ''}`}>
            <button onClick={handleAddToCart} disabled={outOfStock} className="btn-secondary !px-3 !py-4">
              {added ? <Check size={15} /> : <ShoppingBag size={15} />}
              {added ? 'Нэмэгдсэн' : 'Сагсанд нэмэх'}
            </button>
            <button onClick={handleBuyNow} disabled={outOfStock} className="btn-primary !px-3 !py-4">
              Шууд авах
            </button>
          </div>
          {!outOfStock && (
            <MessengerOrderButton
              url={messengerUrl}
              text={`Сайн байна уу! "${product.name}" (${formatPrice(product.price)}) захиалмаар байна.`}
              contentName={product.name}
              productId={product.id}
              className="mt-2.5 w-full !py-3"
            />
          )}

          <ul className="mt-5 rounded-2xl bg-stone px-4 py-1 divide-y divide-black/5 text-sm">
            <li className="flex items-start gap-3 py-3">
              <Truck size={18} className="shrink-0 mt-px" />
              <span>
                <b className="font-semibold">{deliveryFee > 0 ? `Хүргэлт ${formatPrice(deliveryFee)}` : 'Хүргэлт үнэгүй'}</b>, 1–2 хоногт
                {deliveryFee > 0 && rules.threshold > 0 && (
                  <span className="block text-xs text-clay mt-0.5">{freeDeliveryNote(rules)}</span>
                )}
              </span>
            </li>
            <li className="flex items-center gap-3 py-3">
              <Wallet size={18} className="shrink-0" /> Шалгаж хүлээж аваад төлнө
            </li>
            <li className="flex items-center gap-3 py-3">
              <RotateCcw size={18} className="shrink-0" />
              <span>
                7 хоногийн дотор буцаах боломжтой.{' '}
                <Link to="/delivery" className="underline underline-offset-4 hover:no-underline whitespace-nowrap">Нөхцөл харах</Link>
              </span>
            </li>
            <li className="flex items-center gap-3 py-3">
              <Gift size={18} className="shrink-0" /> Бэлэг болгож, мэндчилгээтэй илгээж болно
            </li>
          </ul>

          {product.description && (
            <section className="mt-8">
              <h2 className="font-display font-bold text-xl mb-4">Барааны тухай</h2>
              <ProductDescription text={product.description} className="!text-[15px]" />
            </section>
          )}

          {!outOfStock && <ComboOffer productId={product.id} className="mt-6" />}

          {!outOfStock && (
            <Link
              to={`/bulk?product=${product.id}`}
              className="mt-4 flex items-center gap-2 text-sm rounded-xl border border-dashed border-rule px-4 py-3 hover:border-navy"
            >
              <span aria-hidden="true">🏢</span>
              <span className="flex-1">
                Байгууллагадаа <span className="font-semibold">5+ ширхэг</span> авах уу? Тусгай үнийн санал авах
              </span>
              <span className="text-navy font-medium">→</span>
            </Link>
          )}

          <div className="mt-5 flex items-center flex-wrap gap-x-4 gap-y-2 text-sm">
            <span className="text-clay">Асуух зүйл байна уу?</span>
            {messengerUrl && (
              <a
                href={messengerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-[#0866FF] hover:underline"
              >
                <MessageCircle size={15} /> Messenger-ээр асуух
              </a>
            )}
            <a href={telHref(shopPhone)} className="inline-flex items-center gap-1.5 font-medium hover:text-navy">
              <Phone size={14} /> {shopPhone}
            </a>
          </div>

          <ProductFaq className="mt-8" />
        </div>
      </div>

      {/* Reviews */}
      <section className="mt-12 md:mt-20 max-w-2xl">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-6">
          <h2 className="section-title">
            Хэрэглэгчийн сэтгэгдэл {reviews.length > 0 && `(${reviews.length})`}
          </h2>
          {!showReviewForm && (
            <button type="button" onClick={() => setShowReviewForm(true)} className="btn-secondary">
              <PenLine size={15} /> Сэтгэгдэл бичих
            </button>
          )}
        </div>

        {showReviewForm && (
        <form onSubmit={handleSubmitReview} className="border border-rule rounded-xl p-5 mb-8 space-y-4">
          <div>
            <p className="text-sm font-medium mb-1.5">Таны үнэлгээ</p>
            <StarRating
              value={reviewForm.rating}
              size={22}
              interactive
              onChange={(n) => setReviewForm((f) => ({ ...f, rating: n }))}
            />
          </div>

          {!user && (
            <input
              type="text"
              value={reviewForm.customerName}
              onChange={(e) => setReviewForm((f) => ({ ...f, customerName: e.target.value }))}
              placeholder="Таны нэр"
              className="input-field"
            />
          )}

          <textarea
            value={reviewForm.comment}
            onChange={(e) => setReviewForm((f) => ({ ...f, comment: e.target.value }))}
            placeholder="Сэтгэгдлээ бичнэ үү (заавал биш)"
            rows={3}
            className="input-field resize-none"
          />

          <div>
            <div className="flex flex-wrap gap-2">
              {reviewPhotos.map((src, i) => (
                <div key={i} className="relative w-16 h-16 rounded-lg overflow-hidden border border-rule">
                  <img src={src} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setReviewPhotos((prev) => prev.filter((_, j) => j !== i))}
                    aria-label="Зургийг хасах"
                    className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-ink/70 text-white flex items-center justify-center"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
              {reviewPhotos.length < MAX_REVIEW_PHOTOS && (
                <label
                  className={`w-16 h-16 rounded-lg border border-dashed border-rule flex flex-col items-center justify-center gap-0.5 text-clay cursor-pointer hover:text-navy hover:border-navy transition-colors ${
                    addingPhotos ? 'opacity-50 pointer-events-none' : ''
                  }`}
                >
                  {addingPhotos ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
                  <span className="text-[10px]">Зураг</span>
                  <input type="file" accept="image/*" multiple className="sr-only" onChange={handleAddReviewPhotos} />
                </label>
              )}
            </div>
            <p className="text-[11px] text-clay mt-1.5">
              Хүлээж авсан бараагаа зургаар үзүүлээрэй — {MAX_REVIEW_PHOTOS} хүртэл зураг (заавал биш).
            </p>
          </div>

          {reviewError && <p className="text-sm text-rust">{reviewError}</p>}

          <button type="submit" disabled={submittingReview} className="btn-primary">
            {submittingReview ? <Loader2 size={15} className="animate-spin" /> : null}
            {submittingReview ? 'Илгээж байна...' : 'Сэтгэгдэл илгээх'}
          </button>
        </form>
        )}

        <RatingSummary reviews={reviews} className="mb-8" />

        {reviews.length === 0 ? (
          <p className="text-sm text-clay">Одоогоор сэтгэгдэл алга байна. Эхнийх нь та байгаарай!</p>
        ) : (
          <ul className="space-y-5">
            {reviews.map((review) => (
              <li key={review.id} className="border-b hairline border-solid pb-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{review.customer_name}</span>
                      <StarRating value={review.rating} size={12} />
                    </div>
                    <p className="text-xs text-clay mt-0.5">{formatDate(review.created_at)}</p>
                  </div>
                  {isAdmin && (
                    <button
                      onClick={() => handleDeleteReview(review.id)}
                      aria-label="Устгах"
                      className="text-rust hover:bg-rust-light rounded-lg p-1.5"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
                {review.comment && <p className="text-sm text-clay mt-2 leading-relaxed">{review.comment}</p>}
                {review.images?.length > 0 && (
                  <div className="mt-3 flex gap-2">
                    {review.images.map((src, i) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() => setReviewLightbox({ images: review.images, index: i })}
                        className="w-20 h-20 rounded-lg overflow-hidden bg-sand border border-rule hover:opacity-90"
                        aria-label={`${review.customer_name}-ийн зураг ${i + 1}`}
                      >
                        <img src={resolveImageUrl(src)} alt="" loading="lazy" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {reviewLightbox && (
        <ImageLightbox
          images={reviewLightbox.images}
          startIndex={reviewLightbox.index}
          alt="Хэрэглэгчийн зураг"
          onClose={() => setReviewLightbox(null)}
        />
      )}

      {/* Related products */}
      {related.length > 0 && (
        <section className="mt-12 md:mt-20">
          <h2 className="section-title mb-6">Танд таалагдаж магадгүй</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-8 md:gap-x-5">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      <RecentlyViewed excludeId={product.id} className="mt-12 md:mt-20" />

      {/* Утсан дээр: үндсэн товчнууд дэлгэцнээс гарсан үед доод талд бэхлэгдсэн
          "Сагсанд нэмэх" мөр гарна (доод зайг index.css нэмнэ). */}
      {!outOfStock && (
        <>
          <div
            className={`md:hidden fixed inset-x-0 bottom-0 z-30 bg-white border-t border-rule
              px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] transition-transform duration-300 print:hidden ${
                showStickyBar ? 'translate-y-0' : 'translate-y-full'
              }`}
            aria-hidden={!showStickyBar}
          >
            <div className="flex items-center gap-3">
              {messengerUrl && (
                <a
                  href={messengerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => logFunnelEvent('messenger', product.id)}
                  tabIndex={showStickyBar ? 0 : -1}
                  aria-label="Messenger-ээр асуух"
                  className="w-11 h-11 rounded-full border border-rule text-[#0866FF] flex items-center justify-center shrink-0"
                >
                  <MessageCircle size={20} />
                </a>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium truncate">{product.name}</p>
                <p className="price-tag text-base !font-bold">
                  {formatPrice(selectedTotal)}
                  {quantity > 1 && <span className="text-xs font-normal text-clay"> · {quantity} ширхэг</span>}
                </p>
              </div>
              <button
                onClick={handleAddToCart}
                tabIndex={showStickyBar ? 0 : -1}
                className="btn-primary shrink-0 !px-4"
              >
                {added ? <Check size={15} /> : <ShoppingBag size={15} />}
                {added ? 'Нэмэгдсэн' : 'Сагсанд нэмэх'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
