import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, AlertTriangle, Pencil, Plus, Trash2, X } from 'lucide-react'
import api from '../../utils/api'
import { formatPrice } from '../../utils/format'

// Огноог хөтчийн (Улаанбаатар) цагаар YYYY-MM-DD болгоно.
function ymd(d) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function periodRange(id) {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth()
  if (id === 'today') return { from: ymd(now), to: ymd(now) }
  if (id === '7d') return { from: ymd(new Date(y, m, now.getDate() - 6)), to: ymd(now) }
  if (id === 'month') return { from: ymd(new Date(y, m, 1)), to: ymd(now) }
  if (id === 'lastMonth') return { from: ymd(new Date(y, m - 1, 1)), to: ymd(new Date(y, m, 0)) }
  if (id === 'year') return { from: ymd(new Date(y, 0, 1)), to: ymd(now) }
  return {}
}

const PERIODS = [
  { id: 'today', label: 'Өнөөдөр' },
  { id: '7d', label: '7 хоног' },
  { id: 'month', label: 'Энэ сар' },
  { id: 'lastMonth', label: 'Өмнөх сар' },
  { id: 'year', label: 'Энэ жил' },
  { id: 'all', label: 'Бүгд' },
]

function pct(value) {
  return `${Math.round(value * 100)}%`
}

function Tile({ label, value, note, strong }) {
  return (
    <div className={`border rounded-xl p-5 ${strong ? 'bg-navy text-white border-navy' : 'bg-white border-rule'}`}>
      <p className={`text-sm ${strong ? 'text-white/70' : 'text-clay'}`}>{label}</p>
      <p className="price-tag text-2xl font-bold mt-1">{value}</p>
      {note && <p className={`text-xs mt-1 ${strong ? 'text-white/70' : 'text-clay'}`}>{note}</p>}
    </div>
  )
}

export default function AdminProfitPage() {
  const [period, setPeriod] = useState('month')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [showForm, setShowForm] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(false)
    api
      .get('/orders/admin/profit', { params: periodRange(period) })
      .then(({ data }) => active && setData(data))
      .catch(() => active && setError(true))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [period, reloadKey])

  return (
    <div>
      <div className="flex items-center justify-between flex-wrap gap-3 mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold">Ашиг</h1>
          <p className="text-sm text-clay mt-1">Зарсан үнээс анх авсан үнийг хассан дүн</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full bg-navy text-white text-xs font-semibold px-4 py-2"
        >
          {showForm ? <X size={14} /> : <Plus size={14} />} {showForm ? 'Хаах' : 'Борлуулалт нэмэх'}
        </button>
        <div className="inline-flex flex-wrap rounded-full border border-rule bg-white p-1" role="group" aria-label="Хугацаа">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id)}
              aria-pressed={period === p.id}
              className={`text-xs font-medium rounded-full px-3 py-1.5 transition-colors ${
                period === p.id ? 'bg-navy text-white' : 'text-clay hover:text-ink'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        </div>
      </div>

      {showForm && (
        <ManualSaleForm
          onSaved={() => {
            setShowForm(false)
            setReloadKey((k) => k + 1)
          }}
        />
      )}

      {loading && !data ? (
        <div className="flex justify-center py-16">
          <Loader2 className="animate-spin text-navy" />
        </div>
      ) : error ? (
        <p className="text-sm text-red-600">Тайлан уншихад алдаа гарлаа. Дахин оролдоно уу.</p>
      ) : (
        data && (
          <div className={loading ? 'opacity-60 transition-opacity' : ''}>
            {data.missingProducts > 0 && (
              <div className="flex gap-3 items-start bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-4 mb-5 text-sm">
                <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                <p>
                  <b>{data.missingProducts} барааны</b> анх авсан үнийг оруулаагүй байна — тэдгээрийн ашиг доорх
                  дүнд бүхлээрээ тооцогдож, ашиг бодитоос <b>их</b> харагдаж байна. Доорх хүснэгтээс "Өртөг оруулах" дээр дарж
                  нөхөөрэй.
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <Tile
                label="Борлуулалт"
                value={formatPrice(data.netRevenue)}
                note={data.discounts > 0 ? `Хямдрал −${formatPrice(data.discounts)} хассан` : `${data.orderCount} захиалга`}
              />
              <Tile label="Анх авсан үнэ (өртөг)" value={formatPrice(data.cost)} />
              <Tile
                label="Цэвэр ашиг"
                value={formatPrice(data.profit)}
                strong
                note={`${data.orderCount} захиалга${data.manualCount ? ` + ${data.manualCount} гараар` : ''}`}
              />
              <Tile label="Ашгийн хувь" value={pct(data.margin)} note="Борлуулалтын хэдэн хувь нь ашиг" />
            </div>

            <div className="bg-white border border-rule rounded-xl p-5 overflow-x-auto">
              <p className="font-medium text-sm mb-4">Бараа тус бүрээр</p>
              {data.products.length === 0 ? (
                <p className="text-sm text-clay">Энэ хугацаанд борлуулалт алга.</p>
              ) : (
                <table className="w-full text-sm min-w-[560px]">
                  <thead>
                    <tr className="text-xs text-clay text-left">
                      <th className="font-normal pb-2">Бараа</th>
                      <th className="font-normal pb-2 text-right">Зарсан</th>
                      <th className="font-normal pb-2 text-right">Борлуулалт</th>
                      <th className="font-normal pb-2 text-right">Өртөг</th>
                      <th className="font-normal pb-2 text-right">Ашиг</th>
                      <th className="font-normal pb-2 text-right">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.products.map((p) => (
                      <tr key={`${p.productId}-${p.name}`} className="border-t hairline border-solid">
                        <td className="py-2.5 pr-3">
                          <p className="line-clamp-1">{p.name}</p>
                        </td>
                        <td className="py-2.5 text-right price-tag">{p.qty}</td>
                        <td className="py-2.5 text-right price-tag">{formatPrice(p.revenue)}</td>
                        <td className="py-2.5 text-right price-tag">{p.missingQty > 0 && p.cost === 0 ? '—' : formatPrice(p.cost)}</td>
                        <td className="py-2.5 text-right price-tag font-semibold">
                          {p.profit === null ? (
                            p.productId ? (
                              <Link
                                to={`/admin/products/${p.productId}/edit`}
                                className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline"
                              >
                                <Pencil size={12} /> Өртөг оруулах
                              </Link>
                            ) : (
                              <span className="text-xs text-clay">Өртөг тодорхойгүй</span>
                            )
                          ) : (
                            <span className={p.profit < 0 ? 'text-red-600' : ''}>{formatPrice(p.profit)}</span>
                          )}
                        </td>
                        <td className="py-2.5 text-right price-tag text-clay">
                          {p.profit === null || p.revenue === 0 ? '—' : pct(p.profit / p.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <ManualSalesList period={period} reloadKey={reloadKey} onChanged={() => setReloadKey((k) => k + 1)} />

            <p className="text-xs text-clay mt-4 leading-relaxed">
              Цуцлагдсан захиалга тооцогдохгүй. Хүргэлт, зар сурталчилгааны зардал энд ороогүй. Захиалга өгөх үеийн
              өртгөөр бодно — хожим өртгөө өөрчилсөн ч өмнөх ашиг өөрчлөгдөхгүй (өртөг оруулахаас өмнөх захиалгад
              одоогийн өртгийг ашиглана).
            </p>
          </div>
        )
      )}
    </div>
  )
}

const OTHER = 'other'

function ManualSaleForm({ onSaved }) {
  const [products, setProducts] = useState([])
  const [form, setForm] = useState({
    productId: '',
    name: '',
    quantity: '1',
    unitPrice: '',
    unitCost: '',
    soldAt: ymd(new Date()),
    note: '',
    deductStock: true,
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    api.get('/products').then(({ data }) => setProducts(data.products || [])).catch(() => {})
  }, [])

  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  async function pickProduct(value) {
    if (value === OTHER || value === '') {
      setForm((f) => ({ ...f, productId: value, unitPrice: '', unitCost: '' }))
      return
    }
    const product = products.find((p) => String(p.id) === value)
    setForm((f) => ({ ...f, productId: value, unitPrice: product ? String(Number(product.price)) : '', unitCost: '' }))
    try {
      // Өртөг нь зөвхөн админы (raw) хариунд байдаг.
      const { data } = await api.get(`/products/${value}`, { params: { raw: 1 } })
      const cost = data.product?.cost_price
      if (cost !== null && cost !== undefined) {
        setForm((f) => (f.productId === value ? { ...f, unitCost: String(Number(cost)) } : f))
      }
    } catch {
      /* өртөг уншиж чадаагүй ч гараар бичиж болно */
    }
  }

  const qty = Number(form.quantity) || 0
  const profit =
    form.unitPrice !== '' && form.unitCost !== '' ? (Number(form.unitPrice) - Number(form.unitCost)) * qty : null
  const isOther = form.productId === OTHER

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await api.post('/orders/admin/manual-sales', {
        product_id: isOther ? null : Number(form.productId),
        product_name: isOther ? form.name : undefined,
        quantity: Number(form.quantity),
        unit_price: Number(form.unitPrice),
        unit_cost: form.unitCost === '' ? null : Number(form.unitCost),
        sold_at: form.soldAt,
        note: form.note,
        deduct_stock: !isOther && form.deductStock,
      })
      onSaved()
    } catch (err) {
      setError(err.response?.data?.message || 'Хадгалахад алдаа гарлаа.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-rule rounded-xl p-5 mb-6 space-y-4">
      <div>
        <p className="font-medium">Гараар борлуулалт нэмэх</p>
        <p className="text-xs text-clay mt-0.5">Messenger, биечлэн г.м. сайтаас гадуур зарсан барааг бүртгэнэ</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label htmlFor="ms-product" className="text-sm font-medium block mb-1.5">Бараа</label>
          <select id="ms-product" required value={form.productId} onChange={(e) => pickProduct(e.target.value)} className="input-field">
            <option value="">Бараа сонгох…</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {formatPrice(p.price)} (үлдэгдэл {p.stock})
              </option>
            ))}
            <option value={OTHER}>— Жагсаалтад байхгүй бараа —</option>
          </select>
        </div>
        {isOther && (
          <div className="sm:col-span-2">
            <label htmlFor="ms-name" className="text-sm font-medium block mb-1.5">Барааны нэр</label>
            <input id="ms-name" required value={form.name} onChange={(e) => update('name', e.target.value)} className="input-field" />
          </div>
        )}
        <div>
          <label htmlFor="ms-qty" className="text-sm font-medium block mb-1.5">Тоо ширхэг</label>
          <input id="ms-qty" type="number" min={1} required value={form.quantity} onChange={(e) => update('quantity', e.target.value)} className="input-field" />
        </div>
        <div>
          <label htmlFor="ms-date" className="text-sm font-medium block mb-1.5">Зарсан огноо</label>
          <input id="ms-date" type="date" required max={ymd(new Date())} value={form.soldAt} onChange={(e) => update('soldAt', e.target.value)} className="input-field" />
        </div>
        <div>
          <label htmlFor="ms-price" className="text-sm font-medium block mb-1.5">Нэг ширхэгийг зарсан үнэ (₮)</label>
          <input id="ms-price" type="number" min={0} required value={form.unitPrice} onChange={(e) => update('unitPrice', e.target.value)} className="input-field" />
        </div>
        <div>
          <label htmlFor="ms-cost" className="text-sm font-medium block mb-1.5">Нэг ширхэгийн анх авсан үнэ (₮)</label>
          <input id="ms-cost" type="number" min={0} placeholder="Мэдэхгүй бол хоосон" value={form.unitCost} onChange={(e) => update('unitCost', e.target.value)} className="input-field" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="ms-note" className="text-sm font-medium block mb-1.5">
            Тэмдэглэл <span className="text-xs font-normal text-clay">(заавал биш)</span>
          </label>
          <input id="ms-note" placeholder="Жишээ: Messenger, Бат" value={form.note} onChange={(e) => update('note', e.target.value)} className="input-field" />
        </div>
      </div>
      {!isOther && form.productId && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.deductStock} onChange={(e) => update('deductStock', e.target.checked)} className="accent-navy" />
          Үлдэгдлээс хасах
        </label>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-sm">
          {profit !== null ? (
            <>
              Ашиг: <b className={profit < 0 ? 'text-red-600' : 'text-navy'}>{formatPrice(profit)}</b>
            </>
          ) : (
            <span className="text-clay text-xs">Зарсан болон анх авсан үнээ бичвэл ашиг харагдана</span>
          )}
        </p>
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Нэмэх
        </button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  )
}

function ManualSalesList({ period, reloadKey, onChanged }) {
  const [sales, setSales] = useState([])
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    let active = true
    api
      .get('/orders/admin/manual-sales', { params: periodRange(period) })
      .then(({ data }) => active && setSales(data.sales || []))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [period, reloadKey])

  async function remove(sale) {
    const msg = sale.stock_deducted
      ? `"${sale.product_name}" борлуулалтыг устгах уу? Үлдэгдэлд ${sale.quantity} ширхэг буцаж нэмэгдэнэ.`
      : `"${sale.product_name}" борлуулалтыг устгах уу?`
    if (!window.confirm(msg)) return
    setBusyId(sale.id)
    try {
      await api.delete(`/orders/admin/manual-sales/${sale.id}`)
      onChanged()
    } finally {
      setBusyId(null)
    }
  }

  if (sales.length === 0) return null

  return (
    <div className="bg-white border border-rule rounded-xl p-5 mt-6 overflow-x-auto">
      <p className="font-medium text-sm mb-4">Гараар нэмсэн борлуулалт</p>
      <table className="w-full text-sm min-w-[560px]">
        <thead>
          <tr className="text-xs text-clay text-left">
            <th className="font-normal pb-2">Огноо</th>
            <th className="font-normal pb-2">Бараа</th>
            <th className="font-normal pb-2 text-right">Тоо × үнэ</th>
            <th className="font-normal pb-2 text-right">Ашиг</th>
            <th className="pb-2 w-10" />
          </tr>
        </thead>
        <tbody>
          {sales.map((s) => (
            <tr key={s.id} className="border-t hairline border-solid">
              <td className="py-2.5 pr-3 price-tag text-clay whitespace-nowrap">{s.sold_at}</td>
              <td className="py-2.5 pr-3">
                <p className="line-clamp-1">{s.product_name}</p>
                {s.note && <p className="text-xs text-clay line-clamp-1">{s.note}</p>}
              </td>
              <td className="py-2.5 text-right price-tag whitespace-nowrap">
                {s.quantity} × {formatPrice(s.unit_price)}
              </td>
              <td className="py-2.5 text-right price-tag font-semibold">
                {s.unit_cost === null ? '—' : formatPrice((s.unit_price - s.unit_cost) * s.quantity)}
              </td>
              <td className="py-2.5 text-right">
                <button
                  type="button"
                  onClick={() => remove(s)}
                  disabled={busyId === s.id}
                  className="text-clay hover:text-red-600 p-1"
                  aria-label={`${s.product_name} устгах`}
                >
                  <Trash2 size={15} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
