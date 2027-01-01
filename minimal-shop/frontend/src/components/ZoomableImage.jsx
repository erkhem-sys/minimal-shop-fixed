import { useState } from 'react'

// Компьютер дээр хулгана аваачихад тухайн цэг рүү 2 дахин томорно; дарахад
// onOpen (бүтэн дэлгэцийн харагдац) дуудагдана. Утсан дээр зөвхөн дарахад нээгдэнэ.
export default function ZoomableImage({ src, alt, onOpen, className = '' }) {
  const [zoom, setZoom] = useState(null) // { x, y } хувиар

  function handleMove(e) {
    if (e.pointerType !== 'mouse') return
    const rect = e.currentTarget.getBoundingClientRect()
    setZoom({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    })
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      onPointerMove={handleMove}
      onPointerLeave={() => setZoom(null)}
      aria-label="Зургийг томруулж харах"
      className={`block w-full h-full overflow-hidden cursor-zoom-in ${className}`}
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        className="w-full h-full object-contain mix-blend-multiply transition-transform duration-150 ease-out"
        style={
          zoom
            ? { transform: 'scale(2)', transformOrigin: `${zoom.x}% ${zoom.y}%` }
            : { transform: 'scale(1)' }
        }
      />
    </button>
  )
}
