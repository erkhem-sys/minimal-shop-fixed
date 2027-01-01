import { AlertCircle } from 'lucide-react'

// Бараа ачаалж байх үеийн хоосон картууд — хуудас үсэрч хөдлөхгүй, хүлээлт богино санагдана.
export function ProductGridSkeleton({ count = 6, className = '' }) {
  return (
    <div className={className} role="status" aria-label="Бараа ачааллаж байна">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="animate-pulse" aria-hidden="true">
          <div className="aspect-square rounded-2xl bg-stone" />
          <div className="mt-3 h-4 w-4/5 rounded bg-stone" />
          <div className="mt-2 h-4 w-2/5 rounded bg-stone" />
          <div className="mt-3 h-11 rounded-full bg-stone" />
        </div>
      ))}
    </div>
  )
}

export function LoadError({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center gap-4 text-center py-16" role="alert">
      <AlertCircle size={24} className="text-rust" />
      <p className="text-sm text-clay">{message}</p>
      <button type="button" onClick={onRetry} className="btn-secondary">
        Дахин оролдох
      </button>
    </div>
  )
}
