import { useEffect, useState } from 'react'
import { Plus, Trash2, Printer } from 'lucide-react'
import api from '../../utils/api'
import { formatPrice } from '../../utils/format'
import { resolveImageUrl } from '../../utils/image'
import { useShop } from '../../hooks/useShop'

function emptyItem() {
  return { name: '', quantity: 1, price: 0, amount: 0 }
}

function todayInputValue() {
  return new Date().toISOString().slice(0, 10)
}

function formatDisplayDate(isoDate) {
  if (!isoDate) return ''
  const d = new Date(`${isoDate}T00:00:00`)
  if (Number.isNaN(d.getTime())) return isoDate
  return d.toLocaleDateString('mn-MN', { year: 'numeric', month: 'long', day: 'numeric' })
}

// Систем дэх захиалгатай холбоогүй, админ өөрөө гараас бичиж гаргадаг
// "Зарлагын падаан" — жишээ нь утсаар захиалга авсан, вэбсайт ашиглаагүй
// худалдан авагчид зориулж. Бүх талбарыг энд шууд бичнэ, хадгалахгүй,
// зөвхөн хэвлэхэд зориулагдсан.
export default function AdminManualVoucherPage() {
  const shop = useShop()
  const [voucherNumber, setVoucherNumber] = useState('')
  const [date, setDate] = useState(todayInputValue())
  const [recipientName, setRecipientName] = useState('')
  const [recipientPhone, setRecipientPhone] = useState('')
  const [recipientAddress, setRecipientAddress] = useState('')
  const [items, setItems] = useState([emptyItem()])
  const [signatureImage, setSignatureImage] = useState('')

  useEffect(() => {
    api
      .get('/settings/admin')
      .then(({ data }) => setSignatureImage(data.settings?.signatureImage || ''))
      .catch(() => {})
  }, [])

  // Тоо/нэгж үнэ өөрчлөгдвөл Дүнг автоматаар дахин бодно. Харин Дүнг шууд
  // бичсэн бол (жишээ нь хямдралтай, тохиролцсон үнэ) тэрийг нь даруй
  // ашиглана — тоо/нэгж үнэтэй заавал тааруулахгүй.
  function updateItem(index, field, value) {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item
        const next = { ...item, [field]: value }
        if (field === 'quantity' || field === 'price') {
          next.amount = Number(next.quantity || 0) * Number(next.price || 0)
        }
        return next
      })
    )
  }

  function addItem() {
    setItems((prev) => [...prev, emptyItem()])
  }

  function removeItem(index) {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev))
  }

  const total = items.reduce((sum, item) => sum + Number(item.amount || 0), 0)

  return (
    <div>
      <div className="flex items-center justify-between mb-6 print:hidden">
        <h1 className="font-display font-bold text-2xl">Падаан бичих</h1>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-full bg-ink text-white text-sm font-semibold px-5 py-2.5 hover:bg-navy transition-colors"
        >
          <Printer size={15} /> Хэвлэх
        </button>
      </div>

      <div className="max-w-2xl bg-white border border-rule rounded-xl p-8 print:border-none print:rounded-none print:p-0 print:max-w-none">
        <div className="flex items-start justify-between mb-6">
          <div>
            <p className="font-display font-bold text-lg uppercase">{shop.shopName}</p>
            <p className="text-xs text-clay">Утас: {shop.shopPhone} · {shop.shopEmail}</p>
          </div>
          <div className="text-right">
            <p className="font-display font-bold text-xl">ЗАРЛАГЫН ПАДААН</p>
            <p className="text-xs text-clay flex items-center justify-end gap-1 flex-wrap">
              <span>№</span>
              <input
                value={voucherNumber}
                onChange={(e) => setVoucherNumber(e.target.value)}
                placeholder="—"
                className="w-16 text-right border-b hairline border-solid outline-none focus:border-navy print:border-none"
              />
              <span>·</span>
              <span className="print:hidden">
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="outline-none focus:border-navy"
                />
              </span>
              <span className="hidden print:inline">{formatDisplayDate(date)}</span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 mb-6 pb-6 border-b hairline border-solid text-sm">
          <div>
            <p className="text-xs font-semibold text-clay uppercase tracking-wide mb-1">Илгээгч</p>
            <p>{shop.shopName}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-clay uppercase tracking-wide mb-1">Хүлээн авагч</p>
            <input
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="Нэр"
              className="w-full outline-none border-b hairline border-solid focus:border-navy mb-1 print:border-none print:placeholder-transparent"
            />
            <input
              value={recipientPhone}
              onChange={(e) => setRecipientPhone(e.target.value)}
              placeholder="Утасны дугаар"
              className="w-full outline-none border-b hairline border-solid focus:border-navy mb-1 print:border-none print:placeholder-transparent"
            />
            <input
              value={recipientAddress}
              onChange={(e) => setRecipientAddress(e.target.value)}
              placeholder="Хаяг"
              className="w-full outline-none border-b hairline border-solid focus:border-navy text-clay print:border-none print:placeholder-transparent"
            />
          </div>
        </div>

        <table className="w-full text-sm mb-2">
          <thead>
            <tr className="border-b hairline border-solid text-left text-xs text-clay uppercase tracking-wide">
              <th className="py-2 pr-2 w-8">№</th>
              <th className="py-2 pr-2">Барааны нэр</th>
              <th className="py-2 pr-2 text-right w-20">Тоо</th>
              <th className="py-2 pr-2 text-right w-28">Нэгж үнэ</th>
              <th className="py-2 text-right w-28">Дүн</th>
              <th className="py-2 pl-2 w-8 print:hidden" />
            </tr>
          </thead>
          <tbody>
            {items.map((item, i) => (
              <tr key={i} className="border-b hairline border-solid">
                <td className="py-2 pr-2 text-clay">{i + 1}</td>
                <td className="py-2 pr-2">
                  <input
                    value={item.name}
                    onChange={(e) => updateItem(i, 'name', e.target.value)}
                    placeholder="Барааны нэр"
                    className="w-full outline-none print:placeholder-transparent"
                  />
                </td>
                <td className="py-2 pr-2 text-right">
                  <input
                    type="number"
                    min="0"
                    value={item.quantity}
                    onChange={(e) => updateItem(i, 'quantity', e.target.value)}
                    className="w-full text-right outline-none"
                  />
                </td>
                <td className="py-2 pr-2 text-right">
                  <input
                    type="number"
                    min="0"
                    value={item.price}
                    onChange={(e) => updateItem(i, 'price', e.target.value)}
                    className="w-full text-right outline-none"
                  />
                </td>
                <td className="py-2 text-right">
                  <input
                    type="number"
                    min="0"
                    value={item.amount}
                    onChange={(e) => updateItem(i, 'amount', e.target.value)}
                    className="w-full text-right outline-none price-tag"
                  />
                </td>
                <td className="py-2 pl-2 print:hidden">
                  <button
                    onClick={() => removeItem(i)}
                    aria-label="Мөр хасах"
                    className="w-6 h-6 inline-flex items-center justify-center rounded text-rust hover:bg-rust-light"
                  >
                    <Trash2 size={13} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <button
          onClick={addItem}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-navy hover:underline mb-8 print:hidden"
        >
          <Plus size={14} /> Мөр нэмэх
        </button>

        <div className="flex justify-end mb-8">
          <div className="w-56 space-y-1.5 text-sm">
            <div className="flex justify-between font-semibold text-base pt-1.5 border-t hairline border-solid">
              <span>Нийт дүн</span>
              <span className="price-tag">{formatPrice(total)}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-10 text-sm">
          <div>
            <div className="h-14 flex items-end">
              {signatureImage && <img src={resolveImageUrl(signatureImage)} alt="" className="max-h-14 object-contain" />}
            </div>
            <p className="border-t hairline border-solid pt-1">Тушаасан</p>
            <p className="text-xs text-clay">(гарын үсэг)</p>
          </div>
          <div>
            <p className="mb-8">Хүлээн авсан: _____________________</p>
            <p className="text-xs text-clay">(гарын үсэг)</p>
          </div>
        </div>
      </div>
    </div>
  )
}
