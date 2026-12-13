import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { resolveImageUrl } from '../utils/image'

const MAX_SCALE = 4
const DOUBLE_TAP_SCALE = 2.5
const DOUBLE_TAP_MS = 300
const SWIPE_PX = 50

const clamp = (v, min, max) => Math.min(Math.max(v, min), max)
const distance = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
const midpoint = (a, b) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 })

// Зургийг бүтэн дэлгэцээр харуулна. Сум товч, гарын ← → Esc.
// Утсан дээр: хоёр хуруугаар томруулна, томорсон үед чирж харна, хоёр товшиход
// томруулна/буцаана. Зураг солих шударалт зөвхөн томруулаагүй, нэг хуруутай
// хөдөлгөөнд ажиллана — томруулах үед санамсаргүй дараагийн зураг руу шилжихгүй.
export default function ImageLightbox({ images, startIndex = 0, alt = '', onClose }) {
  const [index, setIndex] = useState(startIndex)
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 })
  const [gesturing, setGesturing] = useState(false)
  const imgRef = useRef(null)
  const viewRef = useRef(view)
  const gesture = useRef({ mode: null, multi: false, lastTap: 0 })
  const count = images.length

  function applyView(next) {
    const img = imgRef.current
    let { scale, x, y } = next
    if (scale <= 1.02) {
      scale = 1
      x = 0
      y = 0
    } else if (img) {
      // Зургийн ирмэг дэлгэцийн голоос хэт холдохгүй байхаар чирэлтийг хязгаарлана.
      const maxX = ((scale - 1) * img.offsetWidth) / 2
      const maxY = ((scale - 1) * img.offsetHeight) / 2
      x = clamp(x, -maxX, maxX)
      y = clamp(y, -maxY, maxY)
    }
    viewRef.current = { scale, x, y }
    setView(viewRef.current)
  }

  const resetView = () => applyView({ scale: 1, x: 0, y: 0 })
  const prev = () => setIndex((i) => (i - 1 + count) % count)
  const next = () => setIndex((i) => (i + 1) % count)

  // Зураг солигдоход томруулалтыг буцаана.
  useEffect(() => {
    viewRef.current = { scale: 1, x: 0, y: 0 }
    setView(viewRef.current)
  }, [index])

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') setIndex((i) => (i - 1 + count) % count)
      if (e.key === 'ArrowRight') setIndex((i) => (i + 1) % count)
    }
    window.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
    }
  }, [count, onClose])

  // Дэлгэцийн цэг (clientX/Y)-ийг зургийн төвөөс хэмжсэн координат болгоно.
  function fromCenter(point) {
    const box = imgRef.current?.parentElement?.getBoundingClientRect()
    if (!box) return { x: 0, y: 0 }
    return { x: point.x - (box.left + box.width / 2), y: point.y - (box.top + box.height / 2) }
  }

  function zoomAt(point, scale) {
    const v = viewRef.current
    const m = fromCenter(point)
    // Хуруун доорх цэг томруулсны дараа ч яг хуруун доороо үлдэнэ.
    const qx = (m.x - v.x) / v.scale
    const qy = (m.y - v.y) / v.scale
    applyView({ scale, x: m.x - scale * qx, y: m.y - scale * qy })
  }

  function onTouchStart(e) {
    const g = gesture.current
    const v = viewRef.current
    setGesturing(true)
    if (e.touches.length >= 2) {
      g.multi = true
      const [a, b] = e.touches
      g.mode = 'pinch'
      g.startDist = distance(a, b)
      g.startView = v
      g.startMid = fromCenter(midpoint(a, b))
    } else if (e.touches.length === 1) {
      const t = e.touches[0]
      g.mode = 'single'
      g.startX = t.clientX
      g.startY = t.clientY
      g.startView = v
      g.moved = false
    }
  }

  function onTouchMove(e) {
    const g = gesture.current
    if (g.mode === 'pinch' && e.touches.length >= 2) {
      const [a, b] = e.touches
      const s0 = g.startView
      const scale = clamp((s0.scale * distance(a, b)) / g.startDist, 1, MAX_SCALE)
      const m = fromCenter(midpoint(a, b))
      const qx = (g.startMid.x - s0.x) / s0.scale
      const qy = (g.startMid.y - s0.y) / s0.scale
      applyView({ scale, x: m.x - scale * qx, y: m.y - scale * qy })
    } else if (g.mode === 'single' && e.touches.length === 1) {
      const t = e.touches[0]
      const dx = t.clientX - g.startX
      const dy = t.clientY - g.startY
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) g.moved = true
      // Томорсон үед нэг хуруугаар чирж харна.
      if (g.startView.scale > 1) applyView({ ...g.startView, x: g.startView.x + dx, y: g.startView.y + dy })
    }
  }

  function onTouchEnd(e) {
    const g = gesture.current
    // Хоёр хуруунаас нэг нь өргөгдсөн: үлдсэн хуруугаар шинээр чирэлт эхэлнэ (шударалт биш).
    if (e.touches.length === 1 && g.mode === 'pinch') {
      const t = e.touches[0]
      g.mode = 'single'
      g.startX = t.clientX
      g.startY = t.clientY
      g.startView = viewRef.current
      g.moved = true
      return
    }
    if (e.touches.length > 0) return

    setGesturing(false)
    const t = e.changedTouches[0]
    const wasMulti = g.multi
    g.multi = false
    const mode = g.mode
    g.mode = null
    if (wasMulti || mode !== 'single') return

    const dx = t.clientX - g.startX
    const dy = t.clientY - g.startY

    if (!g.moved) {
      // Хоёр товшилт: томруулах / буцаах.
      const now = Date.now()
      if (now - g.lastTap < DOUBLE_TAP_MS) {
        g.lastTap = 0
        e.preventDefault()
        if (viewRef.current.scale > 1) resetView()
        else zoomAt({ x: t.clientX, y: t.clientY }, DOUBLE_TAP_SCALE)
      } else {
        g.lastTap = now
      }
      return
    }

    // Зураг солих шударалт: зөвхөн томруулаагүй, хэвтээ чиглэлтэй үед.
    if (g.startView.scale === 1 && Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) {
      ;(dx > 0 ? prev : next)()
    }
  }

  function onDoubleClick(e) {
    e.stopPropagation()
    if (viewRef.current.scale > 1) resetView()
    else zoomAt({ x: e.clientX, y: e.clientY }, DOUBLE_TAP_SCALE)
  }

  const zoomed = view.scale > 1

  return createPortal(
    <div
      className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center overflow-hidden"
      style={{ touchAction: 'none' }}
      role="dialog"
      aria-modal="true"
      aria-label="Зураг томруулж харах"
      onClick={() => !zoomed && onClose()}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
    >
      <div className="relative flex items-center justify-center">
        <img
          ref={imgRef}
          src={resolveImageUrl(images[index])}
          alt={alt}
          className={`max-w-[92vw] max-h-[86vh] object-contain select-none ${zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
          style={{
            transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
            transition: gesturing ? 'none' : 'transform 200ms ease-out',
            willChange: 'transform',
          }}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={onDoubleClick}
          draggable={false}
        />
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onClose()
        }}
        aria-label="Хаах"
        className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
      >
        <X size={22} />
      </button>

      {count > 1 && !zoomed && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              prev()
            }}
            aria-label="Өмнөх зураг"
            className="absolute left-3 md:left-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
          >
            <ChevronLeft size={24} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              next()
            }}
            aria-label="Дараагийн зураг"
            className="absolute right-3 md:right-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
          >
            <ChevronRight size={24} />
          </button>
        </>
      )}

      <p className="absolute bottom-5 left-1/2 -translate-x-1/2 text-sm text-white/90 price-tag text-center pointer-events-none bg-black/50 rounded-full px-3 py-1 empty:hidden">
        {count > 1 && `${index + 1} / ${count}`}
        {zoomed && <span className="block text-xs text-white/60 mt-1">Хоёр товшиход буцна</span>}
      </p>
    </div>,
    document.body
  )
}
