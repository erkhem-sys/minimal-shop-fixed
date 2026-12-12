import { useEffect, useState } from 'react'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import api from '../../utils/api'
import { formatPrice, formatDate } from '../../utils/format'

const EMPTY_FORM = {
  code: '',
  discount_type: 'percent',
  discount_value: '',
  min_order: '',
  max_uses: '',
  expires_at: '',
}

function promoStatus(promo) {
  if (!promo.is_active) return { label: 'Идэвхгүй', className: 'bg-sand text-clay' }
  if (promo.expires_at && new Date(promo.expires_at) < new Date()) {
    return { label: 'Хугацаа дууссан', className: 'bg-sand text-clay' }
  }
  if (promo.max_uses && promo.used_count >= promo.max_uses) {
    return { label: 'Эрх дууссан', className: 'bg-sand text-clay' }
  }
  return { label: 'Идэвхтэй', className: 'bg-navy/10 text-navy' }
}

function describeDiscount(promo) {
  return promo.discount_type === 'percent'
    ? `${Number(promo.discount_value)}%`
    : formatPrice(promo.discount_value)
}

export default function AdminPromoPage() {
  const [promos, setPromos] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    api
      .get('/promo')
      .then(({ data }) => setPromos(data.promos || []))
      .catch(() => setPromos([]))
      .finally(() => setLoading(false))
  }, [])

  function update(key, value) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function handleCreate(e) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const payload = {
        ...form,
        // Сонгосон өдрийн төгсгөл хүртэл (хэрэглэгчийн цагийн бүсээр) хүчинтэй.
        expires_at: form.expires_at ? new Date(`${form.expires_at}T23:59:59`).toISOString() : null,
      }
      const { data } = await api.post('/promo', payload)
      setPromos((prev) => [data.promo, ...prev])
      setForm(EMPTY_FORM)
    } catch (err) {
      setError(err.response?.data?.message || 'Промо код үүсгэхэд алдаа гарлаа.')
    } finally {
      setSaving(false)
    }
  }

  async function handleToggle(promo) {
    setBusyId(promo.id)
    try {
      const { data } = await api.put(`/promo/${promo.id}`, { is_active: !promo.is_active })
      setPromos((prev) => prev.map((p) => (p.id === promo.id ? data.promo : p)))
    } catch {
      window.alert('Төлөв өөрчлөхөд алдаа гарлаа.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(promo) {
    if (!window.confirm(`"${promo.code}" кодыг устгах уу?`)) return
    setBusyId(promo.id)
    try {
      await api.delete(`/promo/${promo.id}`)
      setPromos((prev) => prev.filter((p) => p.id !== promo.id))
    } catch {
      window.alert('Устгахад алдаа гарлаа.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      <h1 className="font-display font-bold text-2xl mb-6">Промо код</h1>

      <form onSubmit={handleCreate} className="bg-white border border-rule rounded-xl p-5 mb-6">
        <p className="text-sm font-medium mb-4">Шинэ код үүсгэх</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="block">
            <span className="block text-xs text-clay mb-1">Код</span>
            <input
              type="text"
              required
              placeholder="SALE20"
              value={form.code}
              onChange={(e) => update('code', e.target.value.toUpperCase())}
              className="input-field uppercase"
            />
          </label>
          <label className="block">
            <span className="block text-xs text-clay mb-1">Хямдрал</span>
            <div className="flex gap-2">
              <input
                type="number"
                required
                min={1}
                max={form.discount_type === 'percent' ? 100 : undefined}
                value={form.discount_value}
                onChange={(e) => update('discount_value', e.target.value)}
                className="input-field flex-1 min-w-0"
              />
              <select
                value={form.discount_type}
                onChange={(e) => update('discount_type', e.target.value)}
                className="input-field w-20 shrink-0"
              >
                <option value="percent">%</option>
                <option value="fixed">₮</option>
              </select>
            </div>
          </label>
          <label className="block">
            <span className="block text-xs text-clay mb-1">Доод захиалгын дүн (₮)</span>
            <input
              type="number"
              min={0}
              placeholder="Хязгааргүй"
              value={form.min_order}
              onChange={(e) => update('min_order', e.target.value)}
              className="input-field"
            />
          </label>
          <label className="block">
            <span className="block text-xs text-clay mb-1">Ашиглах дээд тоо</span>
            <input
              type="number"
              min={1}
              placeholder="Хязгааргүй"
              value={form.max_uses}
              onChange={(e) => update('max_uses', e.target.value)}
              className="input-field"
            />
          </label>
          <label className="block">
            <span className="block text-xs text-clay mb-1">Дуусах огноо</span>
            <input
              type="date"
              value={form.expires_at}
              onChange={(e) => update('expires_at', e.target.value)}
              className="input-field"
            />
          </label>
          <div className="flex items-end">
            <button type="submit" disabled={saving} className="btn-primary w-full justify-center">
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
              Үүсгэх
            </button>
          </div>
        </div>
        {error && <p className="text-sm text-rust mt-3">{error}</p>}
      </form>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-clay">
          <Loader2 size={16} className="animate-spin" /> Уншиж байна...
        </div>
      ) : promos.length === 0 ? (
        <div className="text-center py-16 border border-rule rounded-xl bg-white">
          <p className="text-sm text-clay">Промо код алга байна</p>
        </div>
      ) : (
        <div className="space-y-3">
          {promos.map((promo) => {
            const status = promoStatus(promo)
            return (
              <div
                key={promo.id}
                className="bg-white border border-rule rounded-xl p-4 flex items-center justify-between flex-wrap gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold">{promo.code}</span>
                    <span className="text-sm text-rust font-semibold">-{describeDiscount(promo)}</span>
                    <span className={`text-[11px] font-semibold rounded-full px-2 py-0.5 ${status.className}`}>
                      {status.label}
                    </span>
                  </div>
                  <p className="text-xs text-clay mt-1">
                    Ашигласан: {promo.used_count}
                    {promo.max_uses ? ` / ${promo.max_uses}` : ''}
                    {Number(promo.min_order) > 0 && <> · {formatPrice(promo.min_order)}-өөс дээш</>}
                    {promo.expires_at && <> · {formatDate(promo.expires_at)} хүртэл</>}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggle(promo)}
                    disabled={busyId === promo.id}
                    className="text-xs font-medium rounded-full border border-rule px-3 py-1.5 hover:border-navy disabled:opacity-50"
                  >
                    {promo.is_active ? 'Идэвхгүй болгох' : 'Идэвхжүүлэх'}
                  </button>
                  <button
                    onClick={() => handleDelete(promo)}
                    disabled={busyId === promo.id}
                    aria-label="Устгах"
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-rust hover:bg-rust-light disabled:opacity-50"
                  >
                    {busyId === promo.id ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
