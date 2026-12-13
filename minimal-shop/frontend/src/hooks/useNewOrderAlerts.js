import { useCallback, useEffect, useRef, useState } from 'react'
import api from '../utils/api'
import { formatPrice } from '../utils/format'

// Admin хуудас нээлттэй байхад шинэ захиалга ирснийг шалгах давтамж.
const POLL_MS = 30_000
const LAST_SEEN_KEY = 'admin-last-seen-order-id'
export const NEW_ORDER_EVENT = 'admin:new-order'

function readLastSeen() {
  const value = Number(window.localStorage.getItem(LAST_SEEN_KEY))
  return Number.isFinite(value) && value > 0 ? value : null
}

function writeLastSeen(id) {
  try {
    window.localStorage.setItem(LAST_SEEN_KEY, String(id))
  } catch {
    // localStorage хаалттай бол зүгээр л алгасна.
  }
}

// Файлгүйгээр, WebAudio-оор богино "дин-дон" дуу гаргана.
let audioContext = null
function getAudioContext() {
  if (!audioContext) {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return null
    audioContext = new Ctx()
  }
  return audioContext
}

export function playChime() {
  const ctx = getAudioContext()
  if (!ctx) return
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  const start = ctx.currentTime + 0.02
  ;[
    [880, 0],
    [1320, 0.18],
  ].forEach(([freq, offset]) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, start + offset)
    gain.gain.exponentialRampToValueAtTime(0.35, start + offset + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.5)
    osc.connect(gain).connect(ctx.destination)
    osc.start(start + offset)
    osc.stop(start + offset + 0.55)
  })
}

function notificationSupported() {
  return typeof window !== 'undefined' && 'Notification' in window
}

// Админ самбарт шинэ захиалга ирэхэд: дуу гаргах, хөтчийн мэдэгдэл харуулах,
// "Захиалга" цэсэнд тоо гаргах, табын гарчигт (1) гэж нэмэх.
export default function useNewOrderAlerts({ onOrdersPage }) {
  const [unseenCount, setUnseenCount] = useState(0)
  const [toast, setToast] = useState(null)
  const [permission, setPermission] = useState(notificationSupported() ? Notification.permission : 'unsupported')
  const latestIdRef = useRef(null)

  const check = useCallback(async () => {
    let data
    try {
      ;({ data } = await api.get('/orders/admin/summary'))
    } catch {
      return
    }
    const latest = data.latest
    if (!latest) return

    // Анх ачаалахад: өмнө нь харсан сүүлийн захиалгаас хойш ирснийг тоолно (дуугүй).
    if (latestIdRef.current === null) {
      latestIdRef.current = latest.id
      const lastSeen = readLastSeen()
      if (lastSeen === null) writeLastSeen(latest.id)
      else if (latest.id > lastSeen) setUnseenCount(latest.id - lastSeen)
      return
    }

    if (latest.id <= latestIdRef.current) return
    const newCount = latest.id - latestIdRef.current
    latestIdRef.current = latest.id

    setUnseenCount((n) => n + newCount)
    setToast({ ...latest, count: newCount })
    playChime()
    window.dispatchEvent(new CustomEvent(NEW_ORDER_EVENT))

    if (notificationSupported() && Notification.permission === 'granted') {
      try {
        const n = new Notification(`Шинэ захиалга #${latest.id}`, {
          body: `${latest.customerName} · ${formatPrice(latest.total)}${newCount > 1 ? ` (+${newCount - 1} бусад)` : ''}`,
          icon: '/icon-192.png',
          tag: 'new-order',
        })
        n.onclick = () => {
          window.focus()
          window.location.assign('/admin/orders')
          n.close()
        }
      } catch {
        // Зарим утасны хөтөч `new Notification`-г дэмждэггүй — дуу, toast хангалттай.
      }
    }
  }, [])

  useEffect(() => {
    check()
    const timer = setInterval(check, POLL_MS)
    const onVisible = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onVisible)
    // Хөтөч дууг зөвхөн хэрэглэгч ямар нэг юм дарсны дараа зөвшөөрдөг.
    const unlock = () => getAudioContext()?.resume().catch(() => {})
    window.addEventListener('pointerdown', unlock, { once: true })
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pointerdown', unlock)
    }
  }, [check])

  // Захиалгын хуудсанд орсон бол бүгдийг "харсан" гэж тооцно.
  useEffect(() => {
    if (!onOrdersPage) return
    setUnseenCount(0)
    if (latestIdRef.current !== null) writeLastSeen(latestIdRef.current)
  }, [onOrdersPage, toast])

  // Табын гарчигт харагдаагүй захиалгын тоог нэмнэ.
  useEffect(() => {
    if (!unseenCount) return
    const base = document.title.replace(/^\(\d+\)\s*/, '')
    document.title = `(${unseenCount}) ${base}`
    return () => {
      document.title = document.title.replace(/^\(\d+\)\s*/, '')
    }
  }, [unseenCount])

  async function enableNotifications() {
    playChime()
    if (!notificationSupported()) return
    try {
      const result = await Notification.requestPermission()
      setPermission(result)
    } catch {
      // ignore
    }
  }

  return { unseenCount, toast, dismissToast: () => setToast(null), permission, enableNotifications }
}
