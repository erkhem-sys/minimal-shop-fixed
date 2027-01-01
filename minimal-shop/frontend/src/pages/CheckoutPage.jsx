import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, Landmark, QrCode, Wallet, Loader2, MapPin, ExternalLink, Tag, X, Truck, Plus } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'
import { formatPrice } from '../utils/format'
import { resolveImageUrl } from '../utils/image'
import api from '../utils/api'
import { getOrderAttribution } from '../utils/trafficSource'
import { useCartDiscounts } from '../hooks/useCombos'
import { trackInitiateCheckout } from '../utils/analytics'
import GiftOption, { EMPTY_GIFT, giftPayload } from '../components/GiftOption'
import { useShop } from '../hooks/useShop'
import { computeDeliveryFee, deliveryRules, freeDeliveryNote } from '../utils/delivery'

// Газрын зураг (Leaflet) зөвхөн захиалгын хуудсанд хэрэгтэй тул тусад нь ачаална.
const LocationPicker = lazy(() => import('../components/LocationPicker'))

// Дахин захиалахад бөглөхгүйн тулд сүүлийн хүргэлтийн мэдээллийг зөвхөн энэ
// төхөөрөмж дээр (серверт биш) хадгална. "Арилгах" дарж устгаж болно.
const SAVED_INFO_KEY = 'manuul-checkout-info'

function readSavedInfo() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(SAVED_INFO_KEY) || 'null')
    return raw && typeof raw === 'object' && raw.phone ? raw : null
  } catch {
    return null
  }
}

const DEFAULT_PAYMENT_SETTINGS = {
  bankName: '',
  bankAccount: '',
  bankAccountHolder: '',
  qrImage: '',
  qrNote: '',
  pickupAddress: '',
  pickupMapUrl: '',
  messengerUrl: '',
}

const DELIVERY_OPTIONS = [
  // Хүргэлтийн компанитай гэрээтэй тул хүргэлт үнэгүй. Компанийн API холбогдох
  // хүртэл захиалагч хаяг, утсаа үлдээж, хүргэлтийн ажилтан утсаар холбогдоно.
  { id: 'standard', label: 'Үнэгүй хүргэлт', detail: 'Хүргэлтийн ажилтан утсаар холбогдож хүргэнэ', fee: 0 },
  { id: 'pickup', label: 'Өөрөө очиж авах', detail: 'Дэлгүүрээс очиж авна', fee: 0 },
]

// Урьдчилж төлбөр авдаггүй: хүргэлтийн компани бараа хүлээлгэн өгөхдөө
// төлбөрийг хурааж дэлгүүрт шилжүүлдэг. Банкны шилжүүлэг/QR-ийг дахин нээх
// бол энд нэмж, orderController-ийн ALLOWED_PAYMENTS-д оруулна.
// Улаанбаатарын 9 дүүрэг, хорооны тоо (нийт 204). Хүргэлтийн ажилтан хаягийг
// андуурахгүйн тулд дүүрэг/хороог жагсаалтаас сонгуулна.
const UB_DISTRICTS = [
  { name: 'Баянгол', khoroos: 34 },
  { name: 'Баянзүрх', khoroos: 43 },
  { name: 'Сонгинохайрхан', khoroos: 43 },
  { name: 'Сүхбаатар', khoroos: 20 },
  { name: 'Хан-Уул', khoroos: 25 },
  { name: 'Чингэлтэй', khoroos: 24 },
  { name: 'Налайх', khoroos: 8 },
  { name: 'Багануур', khoroos: 5 },
  { name: 'Багахангай', khoroos: 2 },
]
const COUNTRYSIDE = 'countryside'

const PAYMENT_OPTIONS = [
  { id: 'cash_on_delivery', label: 'Хүргэлтээр төлөх', icon: Wallet, detail: 'Бараагаа шалгаад, хүлээж авахдаа төлнө' },
]

function districtLabel(form) {
  if (form.district === COUNTRYSIDE) return `Орон нутаг: ${form.region.trim()}`
  return `${form.district} дүүрэг, ${form.khoroo}-р хороо`
}

export default function CheckoutPage() {
  const { items, subtotal, clearCart } = useCart()
  // Combo хямдрал промо кодоос өмнө хасагдана — промо нь үлдсэн дүнгээс бодогдоно (сервертэй ижил).
  const { comboDiscount, qtyDiscount } = useCartDiscounts(items)
  const promoBase = subtotal - comboDiscount - qtyDiscount
  const { user } = useAuth()
  const navigate = useNavigate()
  const shop = useShop()
  const { shopName } = shop

  const [savedInfo, setSavedInfo] = useState(readSavedInfo)
  const [form, setForm] = useState(() => ({
    name: user?.name || savedInfo?.name || '',
    phone: user?.phone || savedInfo?.phone || '',
    email: user?.email || '',
    address: savedInfo?.address || '',
    district: savedInfo?.district || '',
    khoroo: savedInfo?.khoroo || '',
    region: savedInfo?.region || '',
    delivery: 'standard',
    payment: 'cash_on_delivery',
  }))
  const [submitting, setSubmitting] = useState(false)
  const [gift, setGift] = useState(EMPTY_GIFT)
  // Имэйл заавал биш тул нууж, "+ Имэйл нэмэх" дарахад л гаргана.
  const [showEmail, setShowEmail] = useState(Boolean(user?.email))
  // Утсан дээр жинхэнэ "Захиалга өгөх" товч харагдахгүй үед доор бэхлэгдсэн мөр гаргана.
  const submitRef = useRef(null)
  const [submitVisible, setSubmitVisible] = useState(false)
  // Хүргэх цэгийн координат — хүргэлтийн компани жолоочийг үүгээр илгээнэ.
  const [location, setLocation] = useState(() => savedInfo?.location || null)
  // Газрын зураг заавал биш тул хүсвэл л нээнэ — утсан дээр гүйлгэхэд хуруу зурагт гацдаг.
  const [showMap, setShowMap] = useState(() => Boolean(savedInfo?.location))
  // Промо код талбар ил байвал кодгүй хүн "хямдралаас хоцорлоо" гэж код хайхаар гардаг.
  const [showPromo, setShowPromo] = useState(false)
  const [error, setError] = useState(null)
  const [paymentSettings, setPaymentSettings] = useState(DEFAULT_PAYMENT_SETTINGS)
  const [promoInput, setPromoInput] = useState('')
  const [promo, setPromo] = useState(null) // { code, discount }
  const [promoError, setPromoError] = useState(null)
  const [applyingPromo, setApplyingPromo] = useState(false)

  // Meta Pixel / GA: захиалга эхлүүлсэн (хуудас нээгдэхэд нэг удаа).
  useEffect(() => {
    trackInitiateCheckout(items, promoBase)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Дутуу орхисон захиалга: зөв утас бичигдсэн бол (бичиж дуусахыг 1.5 сек хүлээгээд)
  // хадгална — захиалгаа дуусгаагүй тохиолдолд admin залгаж туслах боломжтой.
  const lastAbandonedRef = useRef('')
  useEffect(() => {
    const digits = form.phone.replace(/\D/g, '')
    if (submitting || digits.length < 8 || digits.length > 12 || items.length === 0) return
    const payload = {
      visitorId: getOrderAttribution().visitorId,
      phone: form.phone.trim(),
      name: form.name.trim(),
      items: items.map((i) => ({ id: i.id, name: i.name, quantity: i.quantity, price: i.price })),
      total: promoBase,
    }
    const key = JSON.stringify(payload)
    if (key === lastAbandonedRef.current) return
    const timer = setTimeout(() => {
      lastAbandonedRef.current = key
      api.post('/orders/abandoned', payload).catch(() => {})
    }, 1500)
    return () => clearTimeout(timer)
  }, [form.phone, form.name, items, promoBase, submitting])

  useEffect(() => {
    let active = true
    api
      .get('/settings', {
        params: { fields: 'bankName,bankAccount,bankAccountHolder,qrImage,qrNote,pickupAddress,pickupMapUrl,messengerUrl' },
      })
      .then(({ data }) => {
        if (active && data.settings) {
          setPaymentSettings({ ...DEFAULT_PAYMENT_SETTINGS, ...data.settings })
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  // Сагсны дүн өөрчлөгдвөл (жишээ нь өөр таб дээр бараа нэмэхэд) хямдрал буруу
  // болох тул кодыг дахин шалгуулна.
  useEffect(() => {
    if (promo && promo.subtotal !== promoBase) {
      setPromo(null)
      setPromoInput(promo.code)
      setPromoError('Сагс өөрчлөгдсөн тул промо кодоо дахин хэрэглэнэ үү.')
    }
  }, [promoBase, promo])

  // Гэр ахуйн бараа босгоос бага дүнтэй бол энгийн хүргэлт төлбөртэй болно.
  const rules = deliveryRules(shop)
  const standardFee = computeDeliveryFee(items, promoBase, rules)
  const deliveryOptions = DELIVERY_OPTIONS.map((d) =>
    d.id === 'standard' && standardFee > 0
      ? { ...d, label: 'Хүргэлт', detail: [d.detail, freeDeliveryNote(rules)].filter(Boolean).join(' · '), fee: standardFee }
      : d
  )
  const deliveryFee = deliveryOptions.find((d) => d.id === form.delivery)?.fee || 0
  const discount = promo?.discount || 0
  const total = promoBase - discount + deliveryFee

  async function handleApplyPromo() {
    const code = promoInput.trim()
    if (!code) return
    setApplyingPromo(true)
    setPromoError(null)
    try {
      const { data } = await api.post('/promo/validate', { code, subtotal: promoBase })
      setPromo({ code: data.promo.code, discount: Number(data.discount) || 0, subtotal: promoBase })
      setPromoInput('')
    } catch (err) {
      setPromo(null)
      setPromoError(err.response?.data?.message || 'Промо код шалгахад алдаа гарлаа.')
    } finally {
      setApplyingPromo(false)
    }
  }

  function handleRemovePromo() {
    setPromo(null)
    setPromoError(null)
  }

  useEffect(() => {
    const el = submitRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return undefined
    const observer = new IntersectionObserver(([entry]) => setSubmitVisible(entry.isIntersecting))
    observer.observe(el)
    return () => observer.disconnect()
  }, [items.length])

  const showStickyBar = items.length > 0 && !submitVisible
  useEffect(() => {
    document.body.classList.toggle('has-sticky-cta', showStickyBar)
    return () => document.body.classList.remove('has-sticky-cta')
  }, [showStickyBar])

  // Утсан дээр Messenger товч маягтын талбаруудыг дардаг тул энэ хуудсанд нууж,
  // оронд нь дээд хэсэгт текст холбоос харуулна.
  useEffect(() => {
    document.body.classList.add('checkout-open')
    return () => document.body.classList.remove('checkout-open')
  }, [])

  const itemQty = items.reduce((n, i) => n + (Number(i.quantity) || 0), 0)

  function forgetSavedInfo() {
    try {
      window.localStorage.removeItem(SAVED_INFO_KEY)
    } catch {
      // localStorage хаалттай бол алгасна
    }
    setSavedInfo(null)
    setLocation(null)
    setShowMap(false)
    setForm((f) => ({
      ...f,
      name: user?.name || '',
      phone: user?.phone || '',
      address: '',
      district: '',
      khoroo: '',
      region: '',
    }))
  }

  function update(key, value) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (items.length === 0) return
    // Буруу дугаартай захиалгатай холбогдох боломжгүй тул илгээхээс өмнө шалгана.
    const phoneDigits = form.phone.replace(/\D/g, '')
    if (phoneDigits.length < 8 || phoneDigits.length > 12) {
      setError('Утасны дугаараа зөв оруулна уу (8 оронтой).')
      return
    }
    const senderDigits = gift.on ? gift.senderPhone.replace(/\D/g, '') : ''
    if (senderDigits && (senderDigits.length < 8 || senderDigits.length > 12)) {
      setError('Бэлэг илгээгчийн утасны дугаараа зөв оруулна уу (8 оронтой).')
      return
    }
    setSubmitting(true)
    setError(null)

    try {
      const payload = {
        customer: {
          name: form.name,
          phone: form.phone,
          email: form.email,
          address: form.address,
          district: districtLabel(form),
          ...(location && form.delivery !== 'pickup' && form.district !== COUNTRYSIDE
            ? { lat: location.lat, lng: location.lng }
            : {}),
        },
        delivery: form.delivery,
        payment: form.payment,
        items: items.map((i) => ({ product_id: i.id, quantity: i.quantity, price: i.price })),
        promo_code: promo?.code || '',
        total,
        ...giftPayload(gift),
      }
      const { data } = await api.post('/orders', { ...payload, ...getOrderAttribution() })
      // Баталгаажуулах хуудас (зочин хэрэглэгч ч) захиалгаа харахад дугаар + утас хэрэгтэй.
      try {
        window.sessionStorage.setItem('last-order', JSON.stringify({ id: data.order.id, phone: form.phone }))
      } catch {
        // sessionStorage хаалттай бол алгасна
      }
      try {
        window.localStorage.setItem(
          SAVED_INFO_KEY,
          JSON.stringify({
            name: form.name,
            phone: form.phone,
            address: form.address,
            district: form.district,
            khoroo: form.khoroo,
            region: form.region,
            location: location && form.delivery !== 'pickup' ? { lat: location.lat, lng: location.lng } : null,
          })
        )
      } catch {
        // localStorage хаалттай бол алгасна
      }
      clearCart()
      navigate(`/order-confirmation/${data.order.id}`)
    } catch (err) {
      setError(err.response?.data?.message || 'Захиалга илгээхэд алдаа гарлаа. Дахин оролдоно уу.')
    } finally {
      setSubmitting(false)
    }
  }

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-5 py-24 text-center">
        <p className="text-lg font-medium mb-2">Сагс хоосон байна</p>
        <p className="text-sm text-clay">Захиалга өгөхийн өмнө сагсандаа бараа нэмээрэй.</p>
        <Link to="/products" className="btn-primary mt-6">Бараа үзэх</Link>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-5 md:px-8 py-6 md:py-10">
      <h1 className="font-display font-bold text-2xl md:text-3xl mb-8">Захиалга баталгаажуулах</h1>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        <div className="lg:col-span-2 space-y-8">
          {/* Contact & delivery address */}
          <section>
            <p className="eyebrow mb-4"><span className="eyebrow-dot" />Хүргэлтийн мэдээлэл</p>
            {/* Утсан дээр юу авч, хэдийг төлөхөө эхэнд нь харуулна (дэлгэрэнгүй нь доор). */}
            <div className="lg:hidden mb-3 flex items-center gap-3 rounded-xl border border-rule p-3">
              <div className="flex -space-x-3 shrink-0">
                {items.slice(0, 3).map((item) => (
                  <img
                    key={item.id}
                    src={resolveImageUrl(item.image)}
                    alt=""
                    className="w-12 h-12 rounded-lg object-cover bg-sand border-2 border-white"
                  />
                ))}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium leading-snug line-clamp-2">
                  {items.length === 1 ? items[0].name : `${itemQty} бараа`}
                </p>
                {items.length === 1 && <p className="text-xs text-clay">{itemQty} ширхэг</p>}
              </div>
              <p className="price-tag font-bold text-navy shrink-0">{formatPrice(total)}</p>
            </div>
            <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-navy/5 border border-navy/15 px-4 py-3 text-sm">
              <Truck size={17} className="text-navy shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <span className="font-semibold">
                  {deliveryFee === 0 ? 'Хүргэлт үнэгүй.' : `Хүргэлт ${formatPrice(deliveryFee)}.`}
                </span>{' '}
                <span className="text-clay">Урьдчилгаагүй — бараагаа шалгаж хүлээж аваад төлнө.</span>
                {paymentSettings.messengerUrl && (
                  <>
                    {' '}
                    <a
                      href={paymentSettings.messengerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-navy underline underline-offset-2 whitespace-nowrap"
                    >
                      Асуух зүйл байвал бичээрэй
                    </a>
                  </>
                )}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {savedInfo && (
                <p className="sm:col-span-2 rounded-xl bg-navy/5 px-4 py-2.5 text-xs text-clay leading-relaxed">
                  ✓ Өмнөх захиалгын мэдээллээр бөглөгдлөө — шалгаад захиалаарай.{' '}
                  <button type="button" onClick={forgetSavedInfo} className="font-semibold text-navy underline underline-offset-2">
                    Арилгах
                  </button>
                </p>
              )}
              <input
                type="text"
                required
                placeholder="Нэр"
                value={form.name}
                onChange={(e) => update('name', e.target.value)}
                autoComplete="name"
                className="input-field"
              />
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                placeholder="Утасны дугаар"
                value={form.phone}
                onChange={(e) => update('phone', e.target.value)}
                className="input-field"
              />
              {showEmail ? (
                <input
                  type="email"
                  placeholder="Имэйл (баталгаа авахыг хүсвэл)"
                  value={form.email}
                  onChange={(e) => update('email', e.target.value)}
                  autoComplete="email"
                  autoFocus={!user?.email}
                  className="input-field sm:col-span-2"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setShowEmail(true)}
                  className="sm:col-span-2 -mt-1 inline-flex items-center gap-1 text-sm text-clay hover:text-navy justify-self-start"
                >
                  <Plus size={14} /> Имэйл нэмэх <span className="text-xs">(баталгаа авахыг хүсвэл)</span>
                </button>
              )}
              <p className="sm:col-span-2 -mt-2 text-[11px] text-clay leading-relaxed">
                Захиалга дуусаагүй тохиолдолд туслахаар бид энэ дугаараар холбогдож магадгүй.
              </p>
              <select
                required
                aria-label="Дүүрэг"
                value={form.district}
                onChange={(e) => setForm((f) => ({ ...f, district: e.target.value, khoroo: '' }))}
                className={`input-field ${form.district ? '' : 'text-clay'}`}
              >
                <option value="" disabled>Дүүрэг сонгох</option>
                {UB_DISTRICTS.map((d) => (
                  <option key={d.name} value={d.name} className="text-ink">{d.name} дүүрэг</option>
                ))}
                <option value={COUNTRYSIDE} className="text-ink">Орон нутаг (аймаг)</option>
              </select>
              {form.district === COUNTRYSIDE ? (
                <input
                  type="text"
                  required
                  placeholder="Аймаг, сум"
                  value={form.region}
                  onChange={(e) => update('region', e.target.value)}
                  className="input-field"
                />
              ) : (
                <select
                  required
                  aria-label="Хороо"
                  disabled={!form.district}
                  value={form.khoroo}
                  onChange={(e) => update('khoroo', e.target.value)}
                  className={`input-field disabled:opacity-60 ${form.khoroo ? '' : 'text-clay'}`}
                >
                  <option value="" disabled>Хороо сонгох</option>
                  {Array.from(
                    { length: UB_DISTRICTS.find((d) => d.name === form.district)?.khoroos || 0 },
                    (_, i) => (
                      <option key={i + 1} value={i + 1} className="text-ink">{i + 1}-р хороо</option>
                    )
                  )}
                </select>
              )}
              {form.district === COUNTRYSIDE && (
                <p className="sm:col-span-2 -mt-1 text-xs text-clay">
                  Орон нутагт хүргэх нөхцөлийг хүргэлтийн ажилтан утсаар тохирно.
                </p>
              )}
              <input
                type="text"
                required
                placeholder="Байр, орц, давхар, тоот"
                value={form.address}
                onChange={(e) => update('address', e.target.value)}
                className="input-field sm:col-span-2"
              />
              {form.delivery !== 'pickup' && form.district !== COUNTRYSIDE &&
                (showMap ? (
                  <Suspense fallback={<div className="sm:col-span-2 h-56 rounded-xl bg-sand animate-pulse" />}>
                    <LocationPicker value={location} onChange={setLocation} district={form.district} />
                  </Suspense>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowMap(true)}
                    className="sm:col-span-2 flex items-center gap-3 rounded-xl border border-dashed border-rule px-4 py-3 text-left hover:border-navy transition-colors"
                  >
                    <MapPin size={18} className="text-navy shrink-0" />
                    <span className="text-sm leading-snug">
                      <span className="font-medium">Байршлаа газрын зураг дээр тэмдэглэх</span>{' '}
                      <span className="text-clay">(заавал биш — жолооч хурдан олно)</span>
                    </span>
                  </button>
                ))}
            </div>
          </section>

          {/* Delivery options */}
          <section>
            <p className="eyebrow mb-4"><span className="eyebrow-dot" />Хүргэлтийн сонголт</p>
            <div className="space-y-2">
              {deliveryOptions.map((opt) => (
                <label
                  key={opt.id}
                  className={`flex items-center gap-3 border rounded-xl p-4 cursor-pointer transition-colors ${
                    form.delivery === opt.id ? 'border-navy bg-navy/5' : 'border-rule'
                  }`}
                >
                  <input
                    type="radio"
                    name="delivery"
                    checked={form.delivery === opt.id}
                    onChange={() => update('delivery', opt.id)}
                    className="accent-navy"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-medium">{opt.label}</p>
                    <p className="text-xs text-clay">{opt.detail}</p>

                    {opt.id === 'pickup' && form.delivery === 'pickup' && (
                      <div className="mt-3 flex items-start gap-2.5 text-sm">
                        <MapPin size={15} className="text-navy shrink-0 mt-0.5" />
                        <div>
                          <p>{paymentSettings.pickupAddress || 'Хаягийг захиалга өгсний дараа мессежээр илгээнэ.'}</p>
                          {paymentSettings.pickupMapUrl && (
                            <a
                              href={paymentSettings.pickupMapUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1.5 inline-flex items-center gap-1.5 font-medium text-navy hover:underline"
                            >
                              Google Maps дээр харах <ExternalLink size={12} />
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  <span className="price-tag text-sm">{opt.fee === 0 ? 'Үнэгүй' : formatPrice(opt.fee)}</span>
                </label>
              ))}
            </div>
          </section>

          <GiftOption value={gift} onChange={setGift} />

          {/* Payment options */}
          <section>
            <p className="eyebrow mb-4"><span className="eyebrow-dot" />Төлбөр</p>
            <div className="space-y-2">
              {PAYMENT_OPTIONS.map((opt) => {
                const Icon = opt.icon
                return (
                  <label
                    key={opt.id}
                    className={`flex items-center gap-3 border rounded-xl p-4 cursor-pointer transition-colors ${
                      form.payment === opt.id ? 'border-navy bg-navy/5' : 'border-rule'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment"
                      checked={form.payment === opt.id}
                      onChange={() => update('payment', opt.id)}
                      className="accent-navy"
                    />
                    <Icon size={18} className="text-navy shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm font-medium">{opt.label}</p>
                      <p className="text-xs text-clay">{opt.detail}</p>

                      {opt.id === 'qr' && form.payment === 'qr' && (
                        <div className="mt-3">
                          {paymentSettings.qrImage ? (
                            <img
                              src={resolveImageUrl(paymentSettings.qrImage)}
                              alt="QR төлбөр"
                              className="max-w-[250px] rounded-xl border border-rule"
                            />
                          ) : (
                            <p className="text-xs text-clay">QR зураг удахгүй нэмэгдэнэ.</p>
                          )}
                          {paymentSettings.qrNote && <p className="text-sm mt-2">{paymentSettings.qrNote}</p>}
                        </div>
                      )}
                      {opt.id === 'bank_transfer' && form.payment === 'bank_transfer' && (
                        <div className="mt-3 text-sm space-y-0.5">
                          <p className="font-semibold">{paymentSettings.bankName}</p>
                          <p>Данс: {paymentSettings.bankAccount}</p>
                          <p>Нэр: {paymentSettings.bankAccountHolder} <span className="text-clay">({shopName})</span></p>
                          <p className="text-xs text-clay leading-relaxed pt-2">
                            Гүйлгээний утга дээр <span className="font-semibold text-ink">захиалгын дугаар + утасны дугаараа</span>{' '}
                            бичнэ үү (жишээ нь «125 99112233»). Захиалгын дугаар захиалга өгсний дараа гарна.
                          </p>
                        </div>
                      )}
                    </div>
                  </label>
                )
              })}
            </div>
          </section>
        </div>

        {/* Order summary */}
        <div>
          <div className="border border-rule rounded-xl p-6 sticky top-24">
            <p className="eyebrow mb-4"><span className="eyebrow-dot" />Захиалгын дэлгэрэнгүй</p>

            <ul className="space-y-3 mb-4">
              {items.map((item) => (
                <li key={item.id} className="flex gap-3 text-sm">
                  <img src={resolveImageUrl(item.image)} alt={item.name} className="w-12 h-12 rounded-lg object-cover bg-sand shrink-0" />
                  <div className="flex-1">
                    <p className="font-medium leading-snug line-clamp-2">{item.name}</p>
                    <p className="text-clay text-xs mt-0.5">{item.quantity} × {formatPrice(item.price)}</p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="border-t hairline border-solid pt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-clay">Барааны нийт үнэ</span>
                <span className="price-tag">{formatPrice(subtotal)}</span>
              </div>
              {comboDiscount > 0 && (
                <div className="flex justify-between text-rust">
                  <span>Combo хямдрал</span>
                  <span className="price-tag">-{formatPrice(comboDiscount)}</span>
                </div>
              )}
              {qtyDiscount > 0 && (
                <div className="flex justify-between text-rust">
                  <span>Тоо ширхгийн хямдрал</span>
                  <span className="price-tag">-{formatPrice(qtyDiscount)}</span>
                </div>
              )}
              {promo && (
                <div className="flex justify-between text-rust">
                  <span>Хямдрал ({promo.code})</span>
                  <span className="price-tag">-{formatPrice(discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-clay">Хүргэлт</span>
                <span className="price-tag">{deliveryFee === 0 ? 'Үнэгүй' : formatPrice(deliveryFee)}</span>
              </div>
            </div>

            <div className="border-t hairline border-solid mt-4 pt-4">
              {promo ? (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-rust-light px-3 py-2 text-sm">
                  <span className="inline-flex items-center gap-1.5 font-medium text-rust">
                    <Tag size={14} /> {promo.code}
                  </span>
                  <button
                    type="button"
                    onClick={handleRemovePromo}
                    aria-label="Промо код арилгах"
                    className="text-clay hover:text-ink"
                  >
                    <X size={15} />
                  </button>
                </div>
              ) : !showPromo && !promoError ? (
                <button
                  type="button"
                  onClick={() => setShowPromo(true)}
                  className="text-sm text-clay hover:text-navy underline-offset-2 hover:underline"
                >
                  Промо код байгаа юу?
                </button>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    autoFocus={!promoError}
                    placeholder="Промо код"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleApplyPromo()
                      }
                    }}
                    className="input-field flex-1 min-w-0 uppercase"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    disabled={applyingPromo || !promoInput.trim()}
                    className="shrink-0 rounded-lg border border-navy px-3 text-sm font-medium text-navy hover:bg-navy hover:text-white transition-colors disabled:opacity-50"
                  >
                    {applyingPromo ? <Loader2 size={15} className="animate-spin" /> : 'Хэрэглэх'}
                  </button>
                </div>
              )}
              {promoError && <p className="text-xs text-rust mt-2">{promoError}</p>}
            </div>

            <div className="border-t hairline border-solid mt-4 pt-4 flex justify-between items-baseline">
              <span className="font-medium">Нийт дүн</span>
              <span className="price-tag text-xl text-navy">{formatPrice(total)}</span>
            </div>

            {error && <p className="text-sm text-rust mt-4">{error}</p>}

            <button ref={submitRef} type="submit" disabled={submitting} className="btn-primary w-full justify-center mt-6">
              {submitting ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              {submitting ? 'Илгээж байна...' : 'Захиалга өгөх'}
            </button>
          </div>
        </div>

        {/* Утсан дээр доор бэхлэгдсэн мөр — урт маягт гүйлгэж байхад ч захиалах товч харагдана. */}
        <div
          className={`lg:hidden fixed inset-x-0 bottom-0 z-30 bg-white/95 backdrop-blur border-t border-rule
            px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] transition-transform duration-300 print:hidden ${
              showStickyBar ? 'translate-y-0' : 'translate-y-full'
            }`}
          aria-hidden={!showStickyBar}
        >
          {error && <p className="text-xs text-rust mb-2">{error}</p>}
          <div className="flex items-center gap-3">
            <div className="min-w-0">
              <p className="text-[11px] text-clay leading-tight">Нийт дүн</p>
              <p className="price-tag text-lg font-bold leading-tight">{formatPrice(total)}</p>
            </div>
            <button
              type="submit"
              disabled={submitting}
              tabIndex={showStickyBar ? 0 : -1}
              className="btn-primary flex-1 justify-center"
            >
              {submitting ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              {submitting ? 'Илгээж байна...' : 'Захиалга өгөх'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
