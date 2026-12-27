import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Gift, Truck, Wallet } from 'lucide-react'

// Шинэ жилийн бэлгийн баннер — 12/10-аас шинэ жил гартал (Улаанбаатарын
// цагаар) өөрөө гарч, 1/1-нд өөрөө алга болно. Жил бүр гар аргаар асаах,
// унтраах шаардлагагүй. Тоолуур нь жинхэнэ "шинэ жил хүртэлх" хугацааг
// харуулна (зохиомол хямдралын хугацаа биш).
const UB_OFFSET_MS = 8 * 60 * 60 * 1000
const START_DAY = 10 // 12-р сарын хэдний өдрөөс харуулах вэ

function newYearState(nowMs) {
  const ub = new Date(nowMs + UB_OFFSET_MS) // UTC getter-ууд нь UB цагийг өгнө
  if (ub.getUTCMonth() !== 11 || ub.getUTCDate() < START_DAY) return null
  const target = Date.UTC(ub.getUTCFullYear() + 1, 0, 1) - UB_OFFSET_MS
  const left = Math.max(0, target - nowMs)
  return {
    year: ub.getUTCFullYear() + 1,
    days: Math.floor(left / 86400000),
    hours: Math.floor(left / 3600000) % 24,
    minutes: Math.floor(left / 60000) % 60,
    seconds: Math.floor(left / 1000) % 60,
  }
}

const pad = (n) => String(n).padStart(2, '0')

export default function NewYearBanner({ comboAnchor = '#combos' }) {
  const [state, setState] = useState(() => newYearState(Date.now()))

  useEffect(() => {
    if (!state) return undefined
    const id = setInterval(() => setState(newYearState(Date.now())), 1000)
    return () => clearInterval(id)
  }, [state === null])

  if (!state) return null

  const units = [
    [state.days, 'өдөр'],
    [pad(state.hours), 'цаг'],
    [pad(state.minutes), 'минут'],
    [pad(state.seconds), 'секунд'],
  ]

  return (
    <section className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-5 md:px-8 pt-5 md:pt-12">
      <div className="relative overflow-hidden rounded-3xl bg-navy text-white px-4 py-4 md:px-10 md:py-9">
        <span className="pointer-events-none absolute -right-6 -top-6 text-[80px] md:text-[170px] leading-none opacity-15 select-none" aria-hidden="true">
          🎁
        </span>
        <div className="relative grid md:grid-cols-[1fr_auto] gap-3 md:gap-10 items-center">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-white/70 flex items-center gap-1.5">
              <Gift size={14} /> Шинэ жилийн бэлэг · {state.year}
            </p>
            <h2 className="font-display font-bold text-lg md:text-4xl mt-1 md:mt-2 leading-tight">
              Ойр дотныхондоо хэрэгтэй бэлэг өгөөрэй
            </h2>
            <p className="hidden md:block mt-2 text-base text-white/80 max-w-xl">
              Влог хийдэг найздаа мик, ажилдаа сууж буй хамт олондоо компьютерын тавиур — хамт авбал combo үнээр хямд.
            </p>
            <ul className="hidden md:flex mt-3 flex-wrap gap-x-5 gap-y-1.5 text-sm text-white/85">
              <li className="flex items-center gap-1.5"><Truck size={14} /> Хүргэлт үнэгүй</li>
              <li className="flex items-center gap-1.5"><Wallet size={14} /> Хүлээж аваад төлнө</li>
            </ul>
            <div className="mt-3 md:mt-5 flex flex-wrap gap-2 md:gap-3">
              <a href={comboAnchor} className="inline-flex items-center gap-2 rounded-full bg-white text-navy font-semibold text-[13px] md:text-sm px-4 md:px-5 py-2 md:py-2.5 hover:bg-white/90">
                Бэлгийн багц үзэх <ArrowRight size={15} />
              </a>
              <Link to="/bulk" className="inline-flex items-center gap-2 rounded-full border border-white/40 text-white font-semibold text-[13px] md:text-sm px-4 md:px-5 py-2 md:py-2.5 hover:border-white">
                🏢 Байгууллагад олноор
              </Link>
            </div>
          </div>

          <div>
            <div className="flex md:block items-center gap-3">
            <p className="text-[11px] md:text-xs text-white/70 md:mb-2 shrink-0">Шинэ жил<br className="md:hidden" /> хүртэл</p>
            <div className="flex gap-1.5 md:gap-2" role="timer" aria-live="off">
              {units.map(([value, label]) => (
                <div key={label} className="w-[50px] md:w-[74px] rounded-xl md:rounded-2xl bg-white/10 border border-white/15 py-1.5 md:py-2.5 text-center">
                  <span className="block font-display font-bold text-lg md:text-3xl tabular-nums leading-none">{value}</span>
                  <span className="block text-[9px] md:text-[11px] text-white/70 mt-0.5 md:mt-1">{label}</span>
                </div>
              ))}
            </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
