import { Check, ClipboardCheck, Package, Truck, Home, XCircle } from 'lucide-react'

const STEPS = [
  { status: 'pending', label: 'Хүлээн авсан', icon: ClipboardCheck },
  { status: 'processing', label: 'Бэлтгэж байна', icon: Package },
  { status: 'shipped', label: 'Хүргэлтэд гарсан', icon: Truck },
  { status: 'delivered', label: 'Хүргэгдсэн', icon: Home },
]

// Захиалгын явцыг шатаар харуулна. Цуцлагдсан бол тусдаа мэдэгдэл.
export default function OrderProgress({ status }) {
  if (status === 'cancelled') {
    return (
      <div className="flex items-center gap-2.5 rounded-xl bg-rust-light text-rust px-4 py-3 text-sm font-medium">
        <XCircle size={18} /> Захиалга цуцлагдсан
      </div>
    )
  }

  const current = Math.max(0, STEPS.findIndex((s) => s.status === status))

  return (
    <ol className="grid grid-cols-4" aria-label="Захиалгын явц">
      {STEPS.map((step, i) => {
        const done = i < current
        const active = i === current
        const Icon = done ? Check : step.icon
        return (
          <li key={step.status} className="relative flex flex-col items-center text-center" aria-current={active ? 'step' : undefined}>
            {i > 0 && (
              <span
                className={`absolute top-5 right-1/2 w-full h-0.5 -translate-y-1/2 ${i <= current ? 'bg-navy' : 'bg-rule'}`}
                aria-hidden="true"
              />
            )}
            <span
              className={`relative z-10 w-10 h-10 rounded-full flex items-center justify-center border-2 ${
                done || active ? 'bg-navy border-navy text-white' : 'bg-white border-rule text-clay'
              } ${active ? 'ring-4 ring-navy/15' : ''}`}
            >
              <Icon size={17} />
            </span>
            <span className={`mt-2 text-[11px] sm:text-xs leading-tight ${active ? 'font-semibold text-ink' : done ? 'text-ink' : 'text-clay'}`}>
              {step.label}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
