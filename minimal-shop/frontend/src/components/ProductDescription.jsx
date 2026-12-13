import { Check } from 'lucide-react'

// Админ тайлбарыг чөлөөтэй бичдэг ("✅ ...", "* ...", "- ...", эсвэл "A · B · C").
// Мөр бүрийг задлан: тэмдэгтэй мөрүүдийг жагсаалт, бусдыг догол мөр болгоно.
const BULLET_PREFIX = /^\s*(?:[*•\-–]\s+|✅\s*|✔️?\s*|☑️?\s*)/u

function splitSpecs(line) {
  // "170см хүртэл өндөр · Ган төмөр тулгуур · 3 хөлтэй" маягийн нэг мөрт жагсаалт.
  const parts = line.split(/\s+·\s+/).map((p) => p.trim()).filter(Boolean)
  return parts.length >= 3 ? parts : null
}

export function parseDescription(text) {
  const blocks = []
  const pushItem = (item) => {
    const last = blocks[blocks.length - 1]
    if (last?.type === 'list') last.items.push(item)
    else blocks.push({ type: 'list', items: [item] })
  }

  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    if (BULLET_PREFIX.test(line)) {
      pushItem(line.replace(BULLET_PREFIX, '').trim())
      continue
    }
    const specs = splitSpecs(line)
    if (specs) {
      specs.forEach(pushItem)
      continue
    }
    blocks.push({ type: 'text', text: line })
  }
  return blocks
}

export default function ProductDescription({ text, className = '' }) {
  const blocks = parseDescription(text)
  if (blocks.length === 0) return null

  return (
    <div className={`space-y-3 text-sm text-clay leading-relaxed ${className}`}>
      {blocks.map((block, i) =>
        block.type === 'list' ? (
          <ul key={i} className="space-y-1.5">
            {block.items.map((item, j) => (
              <li key={j} className="flex gap-2.5">
                <span className="mt-[3px] w-4 h-4 rounded-full bg-navy/10 text-navy flex items-center justify-center shrink-0">
                  <Check size={11} strokeWidth={3} />
                </span>
                <span className="text-ink/80">{item}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p key={i}>{block.text}</p>
        )
      )}
    </div>
  )
}
