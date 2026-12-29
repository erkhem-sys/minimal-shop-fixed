import { useEffect, useState } from 'react'
import { Copy, Check, Landmark } from 'lucide-react'
import api from '../utils/api'
import { formatPrice } from '../utils/format'
import { useShop } from '../hooks/useShop'

// Банкны шилжүүлгийн "гүйлгээний утга" — backend-ийн transferReference()-тэй ижил хэлбэр.
export function transferReference(orderId, phone) {
  return `${orderId} ${phone || ''}`.trim()
}

function CopyRow({ label, value, display, highlight = false }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard зөвшөөрөлгүй хөтөч — хэрэглэгч гараараа хуулна.
    }
  }

  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 ${
        highlight ? 'bg-navy text-white' : 'bg-sand'
      }`}
    >
      <div className="min-w-0">
        <p className={`text-[11px] ${highlight ? 'text-white/70' : 'text-clay'}`}>{label}</p>
        <p className="font-mono text-sm font-semibold break-all">{display || value}</p>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={`${label} хуулах`}
        className={`shrink-0 inline-flex items-center gap-1 rounded-full text-xs font-medium px-2.5 py-1.5 transition-colors ${
          highlight ? 'bg-white/15 hover:bg-white/25' : 'bg-white hover:bg-rule'
        }`}
      >
        {copied ? <Check size={13} /> : <Copy size={13} />}
        {copied ? 'Хуулсан' : 'Хуулах'}
      </button>
    </div>
  )
}

// Захиалга өгсний дараа банкны шилжүүлгээр төлөх хэрэглэгчид дансны мэдээлэл,
// дүн, гүйлгээний утгыг хуулах товчтой харуулна.
export default function BankTransferInfo({ orderId, phone, total, className = '' }) {
  const { shopName } = useShop()
  const [bank, setBank] = useState(null)

  useEffect(() => {
    let active = true
    api
      .get('/settings', { params: { fields: 'bankName,bankAccount,bankAccountHolder' } })
      .then(({ data }) => {
        if (active) setBank(data.settings || data)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  if (!bank?.bankAccount) return null
  const reference = transferReference(orderId, phone)

  return (
    <div className={`border border-rule rounded-xl p-5 text-left ${className}`}>
      <div className="flex items-center gap-2 mb-1">
        <Landmark size={17} className="text-navy" />
        <p className="font-semibold">Төлбөрөө шилжүүлнэ үү</p>
      </div>
      <p className="text-xs text-clay mb-4">
        {bank.bankName} · Хүлээн авагч: {bank.bankAccountHolder}{' '}
        <span className="text-ink font-medium">({shopName})</span>
      </p>

      <div className="space-y-2">
        <CopyRow label="Дансны дугаар" value={bank.bankAccount} />
        <CopyRow label="Шилжүүлэх дүн" value={String(Math.round(Number(total)))} display={formatPrice(total)} />
        <CopyRow label="Гүйлгээний утга" value={reference} highlight />
      </div>

      <p className="text-xs text-clay leading-relaxed mt-3">
        Гүйлгээний утга дээр <span className="font-semibold text-ink">заавал «{reference}»</span> гэж бичнэ үү
        (захиалгын дугаар + утас). Ингэснээр таны төлбөрийг шуурхай баталгаажуулж, захиалгыг тань бэлтгэж эхэлнэ.
      </p>
    </div>
  )
}
