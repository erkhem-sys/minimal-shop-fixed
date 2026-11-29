// Manuul Gear-ийн лого тэмдэг (манул муурны нүүр) — inline SVG учир ямар ч
// хэмжээнд цочиггүй (crisp) харагдана, растер зурагнаас хөнгөн.
export default function ManulMark({ className = 'w-9 h-9' }) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M 44 55 C 42 40 37 26 28 17 C 22 27 15 36 15 48" />
      <path d="M 56 55 C 58 40 63 26 72 17 C 78 27 85 36 85 48" />
      <path d="M 21 58 L 14 56 L 19 62 L 11 62 L 18 68" strokeWidth="2.3" />
      <path d="M 79 58 L 86 56 L 81 62 L 89 62 L 82 68" strokeWidth="2.3" />
      <ellipse cx="36" cy="43" rx="1.8" ry="2.7" fill="currentColor" stroke="none" transform="rotate(-20 36 43)" />
      <ellipse cx="43.5" cy="40" rx="1.8" ry="2.7" fill="currentColor" stroke="none" transform="rotate(-8 43.5 40)" />
      <ellipse cx="50" cy="39" rx="1.8" ry="2.8" fill="currentColor" stroke="none" />
      <ellipse cx="56.5" cy="40" rx="1.8" ry="2.7" fill="currentColor" stroke="none" transform="rotate(8 56.5 40)" />
      <ellipse cx="64" cy="43" rx="1.8" ry="2.7" fill="currentColor" stroke="none" transform="rotate(20 64 43)" />
      <path d="M 25 58 C 31 52 41 52 47 57 C 41 63 31 63 25 58 Z" strokeWidth="2.4" />
      <path d="M 75 58 C 69 52 59 52 53 57 C 59 63 69 63 75 58 Z" strokeWidth="2.4" />
      <path d="M 46 67 L 54 67 L 50 73 Z" fill="currentColor" stroke="none" />
      <path d="M 50 73 L 50 78" strokeWidth="2.6" />
      <path d="M 50 78 C 46 78 43 81 41.5 85" strokeWidth="2.6" />
      <path d="M 50 78 C 54 78 57 81 58.5 85" strokeWidth="2.6" />
    </svg>
  )
}
