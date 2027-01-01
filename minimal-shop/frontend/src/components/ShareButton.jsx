import { useState } from 'react'
import { Check, Share2 } from 'lucide-react'

// Утсан дээр системийн "Хуваалцах" цэс (Messenger, Facebook г.м.) нээнэ; дэмждэггүй
// хөтөч дээр холбоосыг хуулна.
export default function ShareButton({ title, className = '' }) {
  const [copied, setCopied] = useState(false)

  async function handleShare() {
    const url = window.location.origin + window.location.pathname
    if (navigator.share) {
      // Хэрэглэгч цэсийг хаавал алдаа шиддэг — юу ч хийхгүй.
      await navigator.share({ title, url }).catch(() => {})
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      window.prompt('Холбоосыг хуулна уу:', url)
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label={copied ? 'Холбоос хуулагдлаа' : 'Хуваалцах'}
      title={copied ? 'Холбоос хуулагдлаа' : 'Хуваалцах'}
      className={`w-10 h-10 rounded-full bg-white/90 flex items-center justify-center hover:bg-white transition ${className}`}
    >
      {copied ? <Check size={18} /> : <Share2 size={18} />}
    </button>
  )
}
