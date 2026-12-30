import { MessageCircle } from 'lucide-react'
import { trackContact } from '../utils/analytics'
import { logFunnelEvent } from '../utils/trafficSource'

// Захиалах барааны нэр, үнэ бичигдсэн мессежтэй Messenger чат нээнэ. Олон
// хүн сайтаар бус чатаар захиалахыг илүүд үздэг. Facebook мессежийг урьдчилан
// бөглөдөггүй тохиолдолд ч энгийн чат нээгдэнэ.
export function messengerOrderUrl(base, text) {
  if (!base) return ''
  // encodeURIComponent: зайг "+" биш %20 болгоно (Messenger "+"-ийг шууд харуулж магадгүй).
  return `${base}${base.includes('?') ? '&' : '?'}text=${encodeURIComponent(text)}`
}

export default function MessengerOrderButton({ url, text, label = 'Messenger-ээр захиалах', contentName, productId, className = '' }) {
  if (!url) return null
  return (
    <a
      href={messengerOrderUrl(url, text)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => {
        trackContact(contentName)
        logFunnelEvent('messenger', productId)
      }}
      className={`inline-flex items-center justify-center gap-2 rounded-full border-2 border-[#0866FF] text-[#0866FF] px-5 py-2.5 text-sm font-semibold hover:bg-[#0866FF] hover:text-white transition-colors ${className}`}
    >
      <MessageCircle size={16} /> {label}
    </a>
  )
}
