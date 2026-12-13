import { useEffect, useState } from 'react'
import { BellRing, Check, Loader2, Phone, Mail } from 'lucide-react'
import api from '../../utils/api'
import { formatDate } from '../../utils/format'

// Admin самбар: дууссан бараа ирэхийг хүлээж буй хүмүүс. Бараа ирсэн бол
// дээр нь гарч, залгаж мэдэгдээд "Мэдэгдсэн" гэж тэмдэглэнэ.
export default function StockAlertsPanel() {
  const [alerts, setAlerts] = useState(null)
  const [markingId, setMarkingId] = useState(null)

  useEffect(() => {
    let active = true
    api
      .get('/products/stock-alerts')
      .then(({ data }) => active && setAlerts(data.alerts || []))
      .catch(() => active && setAlerts([]))
    return () => {
      active = false
    }
  }, [])

  async function markNotified(id) {
    setMarkingId(id)
    try {
      await api.put(`/products/stock-alerts/${id}/notified`)
      setAlerts((prev) => prev.filter((a) => a.id !== id))
    } catch {
      window.alert('Тэмдэглэхэд алдаа гарлаа.')
    } finally {
      setMarkingId(null)
    }
  }

  if (!alerts || alerts.length === 0) return null
  const readyCount = alerts.filter((a) => a.stock > 0).length

  return (
    <section className="mb-10 bg-white border border-rule rounded-xl p-5">
      <div className="flex items-center gap-2 mb-1">
        <BellRing size={17} className="text-navy" />
        <h2 className="font-medium text-sm">Бараа хүлээж буй хүмүүс ({alerts.length})</h2>
      </div>
      <p className="text-xs text-clay mb-4">
        {readyCount > 0
          ? `${readyCount} хүний хүлээж буй бараа ирсэн байна — залгаж эсвэл мессеж бичээд "Мэдэгдсэн" дарна уу.`
          : 'Бараа ирэхэд имэйлтэй хүмүүст автоматаар мэдэгдэнэ, бусдад нь та залгаж мэдэгдэнэ.'}
      </p>
      <ul className="divide-y divide-rule">
        {alerts.map((a) => {
          const ready = a.stock > 0
          return (
            <li key={a.id} className="py-3 flex items-center gap-3 flex-wrap">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium line-clamp-1">
                  {a.product_name}
                  {ready ? (
                    <span className="ml-2 rounded-full bg-navy text-white text-[10px] font-semibold px-2 py-0.5">Бараа ирсэн</span>
                  ) : (
                    <span className="ml-2 rounded-full bg-sand text-clay text-[10px] font-semibold px-2 py-0.5">Дууссан</span>
                  )}
                </p>
                <p className="text-xs text-clay mt-0.5 flex items-center gap-3 flex-wrap">
                  <a href={`tel:${a.phone}`} className="inline-flex items-center gap-1 text-ink hover:text-navy">
                    <Phone size={12} /> {a.phone}
                  </a>
                  {a.email && (
                    <span className="inline-flex items-center gap-1">
                      <Mail size={12} /> {a.email}
                      {a.emailed_at && <span className="text-navy">(имэйл явсан)</span>}
                    </span>
                  )}
                  <span>{formatDate(a.created_at)}</span>
                </p>
              </div>
              <button
                onClick={() => markNotified(a.id)}
                disabled={markingId === a.id}
                className="inline-flex items-center gap-1.5 text-xs font-semibold rounded-full border border-rule px-3 py-1.5 hover:border-navy hover:text-navy disabled:opacity-50"
              >
                {markingId === a.id ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                Мэдэгдсэн
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
