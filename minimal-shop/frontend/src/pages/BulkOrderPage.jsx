import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Building2, Check, Gift, Loader2, Phone, Tags, Truck } from 'lucide-react'
import api from '../utils/api'
import { formatPrice } from '../utils/format'
import { resolveImageUrl } from '../utils/image'
import { trackLead } from '../utils/analytics'
import { useShop } from '../hooks/useShop'

const MIN_QTY = 5

const BENEFITS = [
  { icon: Tags, title: 'Тусгай үнэ', text: `${MIN_QTY}+ ширхэгт тоо ширхгээс хамаарч хямдарна` },
  { icon: Truck, title: 'Хүргэлт үнэгүй', text: 'Улаанбаатарт, нэг хаягт бөөнөөр нь' },
  { icon: Gift, title: 'Бэлэгт тохиромжтой', text: 'Шинэ жил, баяр, ажилчдын урамшуулалд' },
]

// Байгууллагын (олноор) захиалга: тоо ширхэг, утсаа үлдээхэд admin залгаж үнэ
// тохирно. FB-д байгууллагуудад шууд хуваалцах холбоос: /bulk (?product=ID).
export default function BulkOrderPage() {
  const { shopName, shopPhone: SHOP_PHONE } = useShop()
  const [params] = useSearchParams()
  const [products, setProducts] = useState([])
  const [form, setForm] = useState({
    productId: params.get('product') || '',
    quantity: '',
    company: '',
    name: '',
    phone: '',
    note: '',
  })
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const [sent, setSent] = useState(false)

  useEffect(() => {
    const prev = document.title
    document.title = `Байгууллагын захиалга | ${shopName}`
    return () => {
      document.title = prev
    }
  }, [shopName])

  useEffect(() => {
    api
      .get('/products')
      .then(({ data }) => setProducts((data.products || []).filter((p) => p.stock > 0)))
      .catch(() => {})
  }, [])

  const selected = useMemo(
    () => products.find((p) => String(p.id) === String(form.productId)),
    [products, form.productId]
  )

  const update = (field, value) => setForm((f) => ({ ...f, [field]: value }))

  async function submit(e) {
    e.preventDefault()
    setError(null)
    const qty = Number(form.quantity)
    if (!Number.isInteger(qty) || qty < MIN_QTY) return setError(`Тоо ширхгээ оруулна уу (${MIN_QTY}-аас дээш).`)
    if (form.phone.replace(/\D/g, '').length < 8) return setError('Утасны дугаараа зөв оруулна уу (8 оронтой).')
    setSending(true)
    try {
      await api.post('/orders/bulk', { ...form, productId: form.productId ? Number(form.productId) : null, quantity: qty })
      trackLead(selected?.name || 'bulk')
      setSent(true)
    } catch (err) {
      setError(err.response?.data?.message || 'Илгээхэд алдаа гарлаа. Утсаар холбогдоно уу.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-5 md:px-8 py-10 md:py-14">
      <p className="eyebrow mb-3"><span className="eyebrow-dot" />Байгууллагад</p>
      <h1 className="font-display font-bold text-3xl md:text-4xl leading-tight">Олноор захиалах — тусгай үнээр</h1>
      <p className="mt-3 text-clay max-w-2xl">
        Ажилчид, хамт олондоо шинэ жилийн бэлэг, урамшуулал авах гэж байна уу? Тоо ширхэг, утсаа үлдээгээрэй —
        бид залгаж үнийг тохирно.
      </p>

      <ul className="mt-6 grid sm:grid-cols-3 gap-3">
        {BENEFITS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex items-start gap-3 rounded-2xl bg-sand p-4">
            <span className="w-9 h-9 rounded-full bg-white flex items-center justify-center shrink-0">
              <Icon size={17} className="text-navy" />
            </span>
            <span>
              <span className="block text-sm font-semibold">{title}</span>
              <span className="block text-xs text-clay mt-0.5">{text}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-8 grid lg:grid-cols-[3fr_2fr] gap-6 items-start">
        {sent ? (
          <div className="rounded-2xl border border-navy/30 bg-navy/5 p-6">
            <p className="font-semibold text-lg flex items-center gap-2">
              <Check size={20} className="text-navy" /> Хүсэлт тань ирлээ, баярлалаа!
            </p>
            <p className="text-sm text-clay mt-2">
              Бид удахгүй <span className="font-mono">{form.phone}</span> дугаар руу залгаж үнийг тохирно. Яаралтай бол{' '}
              <a href={`tel:${SHOP_PHONE}`} className="font-medium text-navy">{SHOP_PHONE}</a> руу залгаарай.
            </p>
            <Link to="/products" className="btn-secondary mt-5 inline-flex">Бараа үзэх</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="rounded-2xl border border-rule bg-white p-5 md:p-6 space-y-4">
            <div>
              <label className="text-sm font-medium block mb-1.5">Бараа</label>
              <select value={form.productId} onChange={(e) => update('productId', e.target.value)} className="input-field">
                <option value="">Хэд хэдэн бараа / хараахан шийдээгүй</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatPrice(p.price)}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium block mb-1.5">Тоо ширхэг *</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={MIN_QTY}
                  required
                  placeholder={`${MIN_QTY}-аас дээш`}
                  value={form.quantity}
                  onChange={(e) => update('quantity', e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="text-sm font-medium block mb-1.5">Утас *</label>
                <input
                  type="tel"
                  inputMode="tel"
                  required
                  placeholder="8 оронтой дугаар"
                  value={form.phone}
                  onChange={(e) => update('phone', e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="text-sm font-medium block mb-1.5">Байгууллага</label>
                <input
                  type="text"
                  placeholder="Байгууллагын нэр"
                  value={form.company}
                  onChange={(e) => update('company', e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="text-sm font-medium block mb-1.5">Таны нэр</label>
                <input
                  type="text"
                  placeholder="Нэр"
                  value={form.name}
                  onChange={(e) => update('name', e.target.value)}
                  className="input-field"
                />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">Нэмэлт мэдээлэл</label>
              <textarea
                rows={3}
                maxLength={1000}
                placeholder="Жишээ нь: 12/30-нд хэрэгтэй, бэлгийн уутанд хийх үү гэх мэт"
                value={form.note}
                onChange={(e) => update('note', e.target.value)}
                className="input-field"
              />
            </div>
            {error && <p className="text-sm text-rust">{error}</p>}
            <button type="submit" disabled={sending} className="btn-primary w-full justify-center">
              {sending ? <Loader2 size={16} className="animate-spin" /> : <Building2 size={16} />}
              Үнийн санал авах
            </button>
            <p className="text-xs text-clay text-center">
              Эсвэл шууд залгаарай:{' '}
              <a href={`tel:${SHOP_PHONE}`} className="font-medium text-navy inline-flex items-center gap-1">
                <Phone size={12} /> {SHOP_PHONE}
              </a>
            </p>
          </form>
        )}

        {selected && (
          <div className="rounded-2xl border border-rule bg-white p-4 flex gap-4 items-center">
            <span className="w-20 h-20 rounded-xl bg-sand overflow-hidden shrink-0">
              {selected.image && <img src={resolveImageUrl(selected.image)} alt="" className="w-full h-full object-contain" />}
            </span>
            <div className="min-w-0">
              <p className="font-semibold leading-snug">{selected.name}</p>
              <p className="text-sm text-clay mt-1">Жижиглэн: {formatPrice(selected.price)}</p>
              <p className="text-xs text-clay mt-0.5">Бэлэн: {selected.stock} ширхэг</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
