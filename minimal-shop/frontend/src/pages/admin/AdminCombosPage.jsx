import { useEffect, useState } from 'react'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import api from '../../utils/api'
import { formatPrice } from '../../utils/format'
import { resolveImageUrl } from '../../utils/image'

const EMPTY_FORM = { product_a_id: '', product_b_id: '', discount: '' }

function Thumb({ product }) {
  return (
    <span className="inline-flex items-center gap-2 min-w-0">
      <span className="w-9 h-9 rounded-md bg-sand overflow-hidden shrink-0">
        {product.image && <img src={resolveImageUrl(product.image)} alt="" className="w-full h-full object-cover" />}
      </span>
      <span className="text-sm truncate">{product.name}</span>
    </span>
  )
}

// Combo: хоёр бараа хамт авбал тогтмол дүнгээр хямдарна. Барааны хуудсанд
// "Хамт авбал хямд" хэсэгт гарч, хямдрал сагсанд автоматаар хасагдана.
export default function AdminCombosPage() {
  const [combos, setCombos] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [busyId, setBusyId] = useState(null)

  async function reload() {
    const { data } = await api.get('/combos/admin')
    setCombos(data.combos || [])
  }

  useEffect(() => {
    Promise.all([api.get('/combos/admin'), api.get('/products')])
      .then(([c, p]) => {
        setCombos(c.data.combos || [])
        setProducts(p.data.products || [])
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const a = products.find((p) => String(p.id) === form.product_a_id)
  const b = products.find((p) => String(p.id) === form.product_b_id)
  const fullPrice = a && b ? Number(a.price) + Number(b.price) : 0
  const discount = Number(form.discount) || 0

  function update(key, value) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function handleCreate(e) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await api.post('/combos', form)
      await reload()
      setForm(EMPTY_FORM)
    } catch (err) {
      setError(err.response?.data?.message || 'Combo үүсгэхэд алдаа гарлаа.')
    } finally {
      setSaving(false)
    }
  }

  async function handleToggle(combo) {
    setBusyId(combo.id)
    try {
      const { data } = await api.put(`/combos/${combo.id}`, { active: !combo.active })
      setCombos((prev) => prev.map((c) => (c.id === combo.id ? { ...c, active: data.combo.active } : c)))
    } catch {
      window.alert('Төлөв өөрчлөхөд алдаа гарлаа.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(combo) {
    if (!window.confirm('Энэ combo-г устгах уу?')) return
    setBusyId(combo.id)
    try {
      await api.delete(`/combos/${combo.id}`)
      setCombos((prev) => prev.filter((c) => c.id !== combo.id))
    } catch {
      window.alert('Устгахад алдаа гарлаа.')
    } finally {
      setBusyId(null)
    }
  }

  const productOptions = (exclude) =>
    products
      .filter((p) => String(p.id) !== exclude)
      .map((p) => (
        <option key={p.id} value={p.id}>
          {p.name} — {formatPrice(p.price)}
        </option>
      ))

  return (
    <div>
      <h1 className="font-display font-bold text-2xl mb-2">Combo</h1>
      <p className="text-sm text-clay mb-6">
        Хоёр бараа хамт авбал хямдарна. Барааны хуудсанд "Хамт авбал хямд" гэж гарч, хямдрал сагсанд автоматаар хасагдана.
      </p>

      <form onSubmit={handleCreate} className="bg-white border border-rule rounded-xl p-5 mb-6">
        <p className="text-sm font-medium mb-4">Шинэ combo үүсгэх</p>
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr_180px] gap-4">
          <label className="block min-w-0">
            <span className="block text-xs text-clay mb-1">1-р бараа</span>
            <select required value={form.product_a_id} onChange={(e) => update('product_a_id', e.target.value)} className="input-field">
              <option value="">Сонгох</option>
              {productOptions(form.product_b_id)}
            </select>
          </label>
          <label className="block min-w-0">
            <span className="block text-xs text-clay mb-1">2-р бараа</span>
            <select required value={form.product_b_id} onChange={(e) => update('product_b_id', e.target.value)} className="input-field">
              <option value="">Сонгох</option>
              {productOptions(form.product_a_id)}
            </select>
          </label>
          <label className="block">
            <span className="block text-xs text-clay mb-1">Хямдрал (₮)</span>
            <input
              type="number"
              required
              min={1}
              max={fullPrice ? fullPrice - 1 : undefined}
              placeholder="5000"
              value={form.discount}
              onChange={(e) => update('discount', e.target.value)}
              className="input-field"
            />
          </label>
        </div>

        {fullPrice > 0 && (
          <p className="mt-4 text-sm">
            Тусад нь: <span className="price-tag">{formatPrice(fullPrice)}</span>
            {discount > 0 && discount < fullPrice && (
              <>
                {' '}→ Combo үнэ: <span className="price-tag font-semibold text-navy">{formatPrice(fullPrice - discount)}</span>
              </>
            )}
          </p>
        )}

        {error && <p className="text-sm text-rust mt-3">{error}</p>}

        <button type="submit" disabled={saving} className="btn-primary mt-4">
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
          Combo нэмэх
        </button>
      </form>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 size={22} className="animate-spin text-clay" />
        </div>
      ) : combos.length === 0 ? (
        <p className="text-sm text-clay bg-white border border-rule rounded-xl p-6 text-center">Combo алга байна.</p>
      ) : (
        <ul className="space-y-3">
          {combos.map((combo) => {
            const full = Number(combo.product_a.price) + Number(combo.product_b.price)
            const soldOut = combo.product_a.stock <= 0 || combo.product_b.stock <= 0
            return (
              <li key={combo.id} className="bg-white border border-rule rounded-xl p-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 min-w-0">
                  <Thumb product={combo.product_a} />
                  <Plus size={14} className="text-clay shrink-0 hidden sm:block" />
                  <Thumb product={combo.product_b} />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                  <span>
                    <span className="price-tag text-clay line-through">{formatPrice(full)}</span>{' '}
                    <span className="price-tag font-semibold">{formatPrice(full - combo.discount)}</span>
                  </span>
                  <span className="text-rust text-xs font-semibold">−{formatPrice(combo.discount)}</span>
                  {soldOut && <span className="text-xs text-clay">Нэг бараа нь дууссан — сайтад харагдахгүй</span>}
                  <span className="flex-1" />
                  <button
                    onClick={() => handleToggle(combo)}
                    disabled={busyId === combo.id}
                    className={`text-xs font-semibold rounded-full px-3 py-1.5 disabled:opacity-50 ${
                      combo.active ? 'bg-navy/10 text-navy' : 'bg-sand text-clay'
                    }`}
                  >
                    {combo.active ? 'Идэвхтэй' : 'Идэвхгүй'}
                  </button>
                  <button
                    onClick={() => handleDelete(combo)}
                    disabled={busyId === combo.id}
                    aria-label="Устгах"
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-rust hover:bg-rust-light disabled:opacity-50"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
