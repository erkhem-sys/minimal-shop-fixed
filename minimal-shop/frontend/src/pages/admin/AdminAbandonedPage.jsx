import { useEffect, useState } from 'react'
import { Loader2, Phone, Check, Trash2, Info, MessageSquare } from 'lucide-react'
import api from '../../utils/api'
import { formatPrice } from '../../utils/format'
import { useShop } from '../../hooks/useShop'

// Утасны мессеж апп-ыг бэлэн тексттэй нээнэ.
function smsLink(item, shopName) {
  const names = item.items.map((i) => i.name || '').filter(Boolean).join(', ')
  const text = `Сайн байна уу! ${shopName} дэлгүүр байна. Та манай сайтаас ${names} (${formatPrice(item.total)}) захиалах гэж байгаад дуусгаагүй байсан. Тусламж хэрэгтэй бол хариу бичээрэй. Үнэгүй хүргэнэ. ${window.location.host.replace(/^www\./, '')}`
  return `sms:${item.phone}?body=${encodeURIComponent(text)}`
}

function timeAgo(dateStr) {
  const minutes = Math.round((Date.now() - new Date(dateStr).getTime()) / 60000)
  if (minutes < 1) return 'Дөнгөж сая'
  if (minutes < 60) return `${minutes} минутын өмнө`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} цагийн өмнө`
  return `${Math.round(hours / 24)} өдрийн өмнө`
}

// Дутуу орхисон захиалга: захиалгын хуудсанд утсаа бичсэн боловч захиалга
// өгөөгүй хүмүүс. Залгаж туслаад "Залгасан" гэж тэмдэглэнэ.
export default function AdminAbandonedPage() {
  const { shopName } = useShop()
  const [list, setList] = useState([])
  const [recovered, setRecovered] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    api
      .get('/orders/abandoned')
      .then(({ data }) => {
        setList(data.checkouts || [])
        setRecovered(data.recovered || 0)
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [])

  async function toggleContacted(item) {
    setBusyId(item.id)
    try {
      const { data } = await api.put(`/orders/abandoned/${item.id}`, { contacted: !item.contacted_at })
      setList((prev) => prev.map((x) => (x.id === item.id ? { ...x, contacted_at: data.contacted_at } : x)))
    } catch {
      window.alert('Хадгалахад алдаа гарлаа.')
    } finally {
      setBusyId(null)
    }
  }

  async function remove(item) {
    if (!window.confirm(`${item.phone} дугаарыг жагсаалтаас устгах уу?`)) return
    setBusyId(item.id)
    try {
      await api.delete(`/orders/abandoned/${item.id}`)
      setList((prev) => prev.filter((x) => x.id !== item.id))
    } catch {
      window.alert('Устгахад алдаа гарлаа.')
    } finally {
      setBusyId(null)
    }
  }

  const waiting = list.filter((x) => !x.contacted_at).length

  return (
    <div>
      <h1 className="font-display font-bold text-2xl mb-2">Дутуу захиалга</h1>
      <p className="text-sm text-clay mb-6 max-w-2xl">
        Захиалгын хуудсанд утсаа бичсэн ч захиалгаа дуусгаагүй хүмүүс. Залгаж асуугаад тусалбал захиалга болох
        магадлал өндөр. Захиалга өгвөл жагсаалтаас өөрөө алга болно.
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6 max-w-2xl">
        <div className="bg-white border border-rule rounded-xl p-4">
          <p className="text-xs text-clay">Залгах хүлээгдэж буй</p>
          <p className="price-tag text-2xl font-bold mt-1">{waiting}</p>
        </div>
        <div className="bg-white border border-rule rounded-xl p-4">
          <p className="text-xs text-clay">Нийт жагсаалтад</p>
          <p className="price-tag text-2xl font-bold mt-1">{list.length}</p>
        </div>
        <div className="bg-white border border-rule rounded-xl p-4">
          <p className="text-xs text-clay">Дараа нь захиалсан</p>
          <p className="price-tag text-2xl font-bold mt-1">{recovered}</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-clay">
          <Loader2 size={16} className="animate-spin" /> Уншиж байна...
        </div>
      ) : error ? (
        <p className="text-sm text-rust">Жагсаалт татахад алдаа гарлаа.</p>
      ) : list.length === 0 ? (
        <p className="text-sm text-clay">Одоогоор дутуу орхисон захиалга алга.</p>
      ) : (
        <ul className="space-y-3 max-w-3xl">
          {list.map((item) => {
            const qty = item.items.reduce((s, i) => s + i.quantity, 0)
            return (
              <li
                key={item.id}
                className={`bg-white border rounded-xl p-4 ${item.contacted_at ? 'border-rule opacity-70' : 'border-navy/30'}`}
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <a href={`tel:${item.phone}`} className="font-mono font-semibold text-base hover:text-navy">
                        {item.phone}
                      </a>
                      {item.name && <span className="text-sm text-clay">· {item.name}</span>}
                      {item.active && (
                        <span className="text-[11px] font-semibold rounded-full bg-navy/10 text-navy px-2 py-0.5">
                          Одоо захиалж байж магадгүй
                        </span>
                      )}
                      {item.contacted_at && (
                        <span className="text-[11px] font-semibold rounded-full bg-sand text-clay px-2 py-0.5">
                          Залгасан
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-clay mt-1">{timeAgo(item.updated_at)}</p>
                  </div>
                  <p className="price-tag font-semibold">{formatPrice(item.total)}</p>
                </div>

                <p className="text-sm mt-2 leading-relaxed">
                  {item.items.map((i) => `${i.name || `#${i.id}`} × ${i.quantity}`).join(', ')}
                  <span className="text-clay"> · {qty} ширхэг</span>
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                  <a href={`tel:${item.phone}`} className="btn-primary !py-2 !px-4 text-sm">
                    <Phone size={14} /> Залгах
                  </a>
                  <a href={smsLink(item, shopName)} className="btn-secondary !py-2 !px-4 text-sm">
                    <MessageSquare size={14} /> SMS бичих
                  </a>
                  <button
                    onClick={() => toggleContacted(item)}
                    disabled={busyId === item.id}
                    className="btn-secondary !py-2 !px-4 text-sm"
                  >
                    <Check size={14} /> {item.contacted_at ? 'Залгаагүй болгох' : 'Залгасан'}
                  </button>
                  <button
                    onClick={() => remove(item)}
                    disabled={busyId === item.id}
                    aria-label="Устгах"
                    className="text-rust hover:bg-rust-light rounded-lg p-2"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <div className="mt-8 flex gap-2.5 rounded-xl bg-navy/5 p-4 text-xs text-clay leading-relaxed max-w-3xl">
        <Info size={15} className="text-navy shrink-0 mt-0.5" />
        <p>
          Утсаа бичээд 10 минут захиалаагүй хүн гарвал танд имэйлээр мэдэгдэнэ — аль болох хурдан холбогдоорой.
          Танихгүй дугаараас залгахад ихэнх хүн авдаггүй тул эхлээд SMS бичээд дараа нь залгаарай.
          Эелдэгээр, жишээ нь "Сайн байна уу, {shopName}-ээс залгаж байна. Захиалга хийх гэж байгаад дуусгаагүй
          байсан тул тусламж хэрэгтэй эсэхийг асуух гэсэн юм" гэж эхлээрэй. Мэдээлэл 30 хоногийн дараа автоматаар
          устана.
        </p>
      </div>
    </div>
  )
}
