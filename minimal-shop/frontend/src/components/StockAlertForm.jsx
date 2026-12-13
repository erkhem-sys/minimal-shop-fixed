import { useState } from 'react'
import { BellRing, Check, Loader2 } from 'lucide-react'
import api from '../utils/api'

// Дууссан бараан дээр: "Бараа ирэхэд мэдэгдье" — утас (заавал), имэйл (заавал биш).
export default function StockAlertForm({ productId, compact = false }) {
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setSending(true)
    try {
      await api.post(`/products/${productId}/stock-alert`, { phone: phone.trim(), email: email.trim() })
      setDone(true)
    } catch (err) {
      setError(err.response?.data?.message || 'Илгээхэд алдаа гарлаа. Дахин оролдоно уу.')
    } finally {
      setSending(false)
    }
  }

  if (done) {
    return (
      <div className="flex items-start gap-2.5 rounded-xl bg-navy/5 p-4 text-sm">
        <Check size={17} className="text-navy shrink-0 mt-0.5" />
        <p>
          Бүртгэлээ! Бараа ирмэгц {email ? 'имэйлээр болон ' : ''}утсаар тантай холбогдоно.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className={`rounded-xl border border-rule p-4 ${compact ? '' : 'mt-6'}`}>
      <p className="flex items-center gap-2 font-semibold text-sm">
        <BellRing size={16} className="text-navy" /> Бараа ирэхэд мэдэгдье
      </p>
      <p className="text-xs text-clay mt-1 mb-3">Дугаараа үлдээвэл бараа ирмэгц тантай холбогдоно.</p>
      <div className={`grid gap-2 ${compact ? '' : 'sm:grid-cols-2'}`}>
        <input
          type="tel"
          inputMode="tel"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Утасны дугаар"
          aria-label="Утасны дугаар"
          className="input-field"
        />
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Имэйл (заавал биш)"
          aria-label="Имэйл"
          className="input-field"
        />
      </div>
      {error && <p className="text-xs text-rust mt-2">{error}</p>}
      <button type="submit" disabled={sending} className="btn-primary w-full justify-center mt-3">
        {sending ? <Loader2 size={15} className="animate-spin" /> : <BellRing size={15} />}
        {sending ? 'Илгээж байна...' : 'Ирэхэд мэдэгдэх'}
      </button>
    </form>
  )
}
