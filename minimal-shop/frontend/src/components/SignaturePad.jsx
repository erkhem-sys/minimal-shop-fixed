import { useRef, useState } from 'react'

// Хулгана/хурууны хөдөлгөөнөөр шулуун зураасаар гарын үсэг зурах canvas.
// Зурж дуусах бүрд (pointerup) PNG data URI-г onChange-ээр буцаана — энэ
// утгыг admin тохиргоонд хадгалбал бүх падаанд дахин ашиглагдана.
export default function SignaturePad({ onChange, width = 320, height = 140 }) {
  const canvasRef = useRef(null)
  const drawingRef = useRef(false)
  const lastPointRef = useRef(null)
  const [isEmpty, setIsEmpty] = useState(true)

  function getPoint(e) {
    const rect = canvasRef.current.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  function handlePointerDown(e) {
    e.preventDefault()
    canvasRef.current.setPointerCapture(e.pointerId)
    drawingRef.current = true
    lastPointRef.current = getPoint(e)
  }

  function handlePointerMove(e) {
    if (!drawingRef.current) return
    e.preventDefault()
    const ctx = canvasRef.current.getContext('2d')
    const point = getPoint(e)
    ctx.strokeStyle = '#1A1A1E'
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y)
    ctx.lineTo(point.x, point.y)
    ctx.stroke()
    lastPointRef.current = point
    setIsEmpty(false)
  }

  function handlePointerUp() {
    if (!drawingRef.current) return
    drawingRef.current = false
    onChange(canvasRef.current.toDataURL('image/png'))
  }

  function handleClear() {
    const canvas = canvasRef.current
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height)
    setIsEmpty(true)
    onChange('')
  }

  return (
    <div>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        className="border border-rule rounded-lg bg-white touch-none cursor-crosshair"
        style={{ touchAction: 'none' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      />
      <div className="flex items-center gap-3 mt-2">
        <p className="text-xs text-clay">Хулгана эсвэл хурууны оролтоор энд гарын үсгээ зурна уу.</p>
        {!isEmpty && (
          <button type="button" onClick={handleClear} className="text-xs font-medium text-rust hover:underline shrink-0">
            Цэвэрлэх
          </button>
        )}
      </div>
    </div>
  )
}
