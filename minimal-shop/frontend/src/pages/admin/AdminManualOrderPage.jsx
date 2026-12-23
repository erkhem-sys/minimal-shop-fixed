import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Loader2, Plus, Trash2, Minus } from 'lucide-react'
import api from '../../utils/api'
import { formatPrice } from '../../utils/format'
import { computeDiscounts } from '../../utils/pricing'
import { useCombos } from '../../hooks/useCombos'
import { UB_DISTRICTS, COUNTRYSIDE } from '../../utils/districts'

// Чат, утсаар авсан захиалгыг сайтаар дамжуулалгүй бүртгэнэ. Үнэ, combo
// хямдрал, үлдэгдлийг сервер сайтын захиалгатай яг адил бодно.
const SOURCES = [
  { id: 'messenger', label: 'Messenger' },
  { id: 'phone', label: 'Утсаар' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'walkin', label: 'Биечлэн' },
  { id: 'other', label: 'Бусад' },
]

const EMPTY_FORM = {
  name: '',
  phone: '',
  email: '',
  delivery: 'standard',
  district: '',
  khoroo: '',
  region: '',
  address: '',
  source: 'messenger',
}

function districtLabel(form) {
  if (form.district === COUNTRYSIDE) return `Орон нутаг: ${form.region.trim()}`
  return `${form.district} дүүрэг, ${form.khoroo}-р хороо`
}

export default function AdminManualOrderPage() {
  const navigate = useNavigate()
  const combos = useCombos()
  const [products, setProducts] = useState([])
  const [lines, setLines] = useState([]) // [{ id, quantity }]
  const [picker, setPicker] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get('/products')
      .then(({ data }) => setProducts(data.products || []))
      .catch(() => setError('Бараа татахад алдаа гарлаа.'))
  }, [])

  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }))
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])

  const rows = lines.map((l) => ({ ...l, product: byId.get(l.id) })).filter((r) => r.product)
  const subtotal = rows.reduce((s, r) => s + Number(r.product.price) * r.quantity, 0)
  const { comboDiscount, qtyDiscount } = computeDiscounts(
    rows.map((r) => ({ id: r.id, quantity: r.quantity, price: r.product.price, tiers: r.product.quantity_tiers || [] })),
    combos
  )
  const total = subtotal - comboDiscount - qtyDiscount

  const addLine = (id) => {
    const pid = Number(id)
    if (!pid) return
    setLines((prev) =>
      prev.some((l) => l.id === pid)
        ? prev.map((l) => (l.id === pid ? { ...l, quantity: l.quantity + 1 } : l))
        : [...prev, { id: pid, quantity: 1 }]
    )
    setPicker('')
  }
  const setQty = (id, quantity) =>
    setLines((prev) => (quantity < 1 ? prev.filter((l) => l.id !== id) : prev.map((l) => (l.id === id ? { ...l, quantity } : l))))

  const pickup = form.delivery === 'pickup'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (rows.length === 0) return setError('Бараа нэмнэ үү.')
    const digits = form.phone.replace(/\D/g, '')
    if (digits.length < 8 || digits.length > 12) return setError('Утасны дугаараа зөв оруулна уу (8 оронтой).')
    const over = rows.find((r) => r.quantity > r.product.stock)
    if (over) return setError(`"${over.product.name}" барааны үлдэгдэл ${over.product.stock} ширхэг байна.`)

    setSaving(true)
    try {
      const { data } = await api.post('/orders/manual', {
        customer: {
          name: form.name,
          phone: form.phone,
          email: form.email,
          address: pickup ? '' : form.address,
          district: pickup ? '' : districtLabel(form),
        },
        delivery: form.delivery,
        source: form.source,
        items: rows.map((r) => ({ product_id: r.id, quantity: r.quantity })),
      })
      navigate("/admin/orders")
    } catch (err) {
      setError(err.response?.data?.message || 'Захиалга хадгалахад алдаа гарлаа.')
      setSaving(false)
    }
  }

  return (
    <div className="max-w-3xl">
      <Link to="/admin/orders" className="inline-flex items-center gap-1.5 text-sm text-clay hover:text-navy mb-4">
        <ArrowLeft size={15} /> Захиалга
      </Link>
      <h1 className="font-display font-bold text-2xl mb-2">Захиалга нэмэх</h1>
      <p className="text-sm text-clay mb-6">
        Чат, утсаар авсан захиалгаа энд бүртгэнэ. Үлдэгдлээс хасагдаж, захиалгын жагсаалт ба тайланд орно.
      </p>

      <form onSubmit={handleSubmit} className="space-y-5">
        <section className="bg-white border border-rule rounded-xl p-5">
          <p className="text-sm font-semibold mb-3">Хаанаас ирсэн бэ?</p>
          <div className="flex flex-wrap gap-2">
            {SOURCES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => update('source', s.id)}
                className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
                  form.source === s.id ? 'bg-navy text-white border-navy' : 'border-rule hover:border-navy'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </section>

        <section className="bg-white border border-rule rounded-xl p-5">
          <p className="text-sm font-semibold mb-3">Бараа</p>
          <select value={picker} onChange={(e) => addLine(e.target.value)} className="input-field" aria-label="Бараа нэмэх">
            <option value="">+ Бараа сонгох</option>
            {products.map((p) => (
              <option key={p.id} value={p.id} disabled={p.stock < 1}>
                {p.name} — {formatPrice(p.price)} {p.stock < 1 ? '(дууссан)' : `(${p.stock} ш)`}
              </option>
            ))}
          </select>

          {rows.length > 0 && (
            <ul className="mt-4 divide-y divide-rule">
              {rows.map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{r.product.name}</p>
                    <p className="text-xs text-clay price-tag">{formatPrice(r.product.price)}</p>
                  </div>
                  <div className="flex items-center border border-rule rounded-full">
                    <button type="button" onClick={() => setQty(r.id, r.quantity - 1)} className="w-8 h-8 flex items-center justify-center" aria-label="Хасах">
                      <Minus size={13} />
                    </button>
                    <span className="w-7 text-center text-sm">{r.quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQty(r.id, r.quantity + 1)}
                      disabled={r.quantity >= r.product.stock}
                      className="w-8 h-8 flex items-center justify-center disabled:opacity-30"
                      aria-label="Нэмэх"
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                  <button type="button" onClick={() => setQty(r.id, 0)} className="text-clay hover:text-rust" aria-label="Устгах">
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {rows.length > 0 && (
            <div className="mt-3 border-t border-rule pt-3 space-y-1.5 text-sm">
              {comboDiscount + qtyDiscount > 0 && (
                <>
                  <div className="flex justify-between text-clay">
                    <span>Барааны үнэ</span>
                    <span className="price-tag">{formatPrice(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-rust">
                    <span>Хямдрал (combo / тоо ширхэг)</span>
                    <span className="price-tag">-{formatPrice(comboDiscount + qtyDiscount)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between font-semibold">
                <span>Нийт</span>
                <span className="price-tag text-navy">{formatPrice(total)}</span>
              </div>
            </div>
          )}
        </section>

        <section className="bg-white border border-rule rounded-xl p-5">
          <p className="text-sm font-semibold mb-3">Худалдан авагч</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required placeholder="Нэр" value={form.name} onChange={(e) => update('name', e.target.value)} className="input-field" />
            <input required type="tel" placeholder="Утасны дугаар" value={form.phone} onChange={(e) => update('phone', e.target.value)} className="input-field" />
            <input type="email" placeholder="Имэйл (заавал биш)" value={form.email} onChange={(e) => update('email', e.target.value)} className="input-field sm:col-span-2" />
          </div>

          <div className="flex gap-2 mt-4">
            {[
              { id: 'standard', label: 'Хүргэлт' },
              { id: 'pickup', label: 'Өөрөө очиж авна' },
            ].map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => update('delivery', d.id)}
                className={`rounded-full border px-3.5 py-1.5 text-sm ${
                  form.delivery === d.id ? 'bg-navy text-white border-navy' : 'border-rule hover:border-navy'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          {!pickup && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
              <select
                required
                aria-label="Дүүрэг"
                value={form.district}
                onChange={(e) => setForm((f) => ({ ...f, district: e.target.value, khoroo: '' }))}
                className="input-field"
              >
                <option value="" disabled>Дүүрэг сонгох</option>
                {UB_DISTRICTS.map((d) => (
                  <option key={d.name} value={d.name}>{d.name} дүүрэг</option>
                ))}
                <option value={COUNTRYSIDE}>Орон нутаг (аймаг)</option>
              </select>
              {form.district === COUNTRYSIDE ? (
                <input required placeholder="Аймаг, сум" value={form.region} onChange={(e) => update('region', e.target.value)} className="input-field" />
              ) : (
                <select
                  required
                  aria-label="Хороо"
                  disabled={!form.district}
                  value={form.khoroo}
                  onChange={(e) => update('khoroo', e.target.value)}
                  className="input-field disabled:opacity-60"
                >
                  <option value="" disabled>Хороо сонгох</option>
                  {Array.from({ length: UB_DISTRICTS.find((d) => d.name === form.district)?.khoroos || 0 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>{i + 1}-р хороо</option>
                  ))}
                </select>
              )}
              <input
                required
                placeholder="Байр, орц, давхар, тоот"
                value={form.address}
                onChange={(e) => update('address', e.target.value)}
                className="input-field sm:col-span-2"
              />
            </div>
          )}
        </section>

        {error && <p className="text-sm text-rust">{error}</p>}

        <button type="submit" disabled={saving} className="btn-primary">
          {saving && <Loader2 size={15} className="animate-spin" />}
          {saving ? 'Хадгалж байна...' : `Захиалга бүртгэх${rows.length ? ` · ${formatPrice(total)}` : ''}`}
        </button>
      </form>
    </div>
  )
}
