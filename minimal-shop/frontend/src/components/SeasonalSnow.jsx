import { useMemo } from 'react'

// Зөвхөн өвлийн улиралд (12, 1, 2-р сар — Шинэ жилийн үе) идэвхжинэ, бусад
// үед юу ч харагдахгүй тул дараа жил эндээс гар аргаар унтраах шаардлагагүй.
const WINTER_MONTHS = [11, 0, 1] // Date().getMonth(): 11=12-р сар, 0=1-р сар, 1=2-р сар

// Бараа, бичвэрийг халхлахгүйн тулд цөөн, бүдэг.
const FLAKE_COUNT = 14

function randomBetween(min, max) {
  return Math.random() * (max - min) + min
}

export default function SeasonalSnow() {
  const isWinter = WINTER_MONTHS.includes(new Date().getMonth())

  const flakes = useMemo(() => {
    if (!isWinter) return []
    return Array.from({ length: FLAKE_COUNT }).map((_, i) => ({
      id: i,
      left: randomBetween(0, 100),
      size: randomBetween(4, 9),
      duration: randomBetween(8, 18),
      delay: randomBetween(0, 12),
      drift: randomBetween(-40, 40),
      opacity: randomBetween(0.3, 0.6),
    }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!isWinter) return null

  return (
    <div className="fixed inset-0 pointer-events-none z-40 overflow-hidden" aria-hidden="true">
      {flakes.map((flake) => (
        <span
          key={flake.id}
          className="snowflake"
          style={{
            left: `${flake.left}%`,
            width: flake.size,
            height: flake.size,
            opacity: flake.opacity,
            animationDuration: `${flake.duration}s`,
            animationDelay: `${flake.delay}s`,
            '--drift': `${flake.drift}px`,
          }}
        />
      ))}
    </div>
  )
}
