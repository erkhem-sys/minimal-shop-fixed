import { logFunnelEvent } from '../utils/trafficSource'

// Сайтын баруун доод буланд байрлах Messenger чат товч. Холбоосыг Admin →
// Тохиргоо хэсгээс оруулна; хоосон бол товч харагдахгүй.
export default function MessengerButton({ url }) {
  if (!url) return null
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => logFunnelEvent('messenger')}
      aria-label="Messenger-ээр бичих"
      title="Messenger-ээр бичих"
      className="messenger-fab fixed bottom-5 right-5 z-40 w-14 h-14 rounded-full shadow-lg flex items-center justify-center
        bg-[#0866FF] text-white hover:scale-105 transition-all duration-300 print:hidden"
    >
      <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor" aria-hidden="true">
        <path d="M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.19 5.44 3.14 7.17.16.14.26.35.27.57l.05 1.78a.8.8 0 0 0 1.12.71l1.99-.88a.8.8 0 0 1 .53-.04c.91.25 1.88.39 2.9.39 5.64 0 10-4.13 10-9.7C22 6.13 17.64 2 12 2Zm6 7.46-2.94 4.66a1.5 1.5 0 0 1-2.17.4l-2.34-1.75a.6.6 0 0 0-.72 0l-3.16 2.4c-.42.32-.97-.18-.69-.63l2.94-4.66a1.5 1.5 0 0 1 2.17-.4l2.34 1.75a.6.6 0 0 0 .72 0l3.16-2.4c.42-.32.97.18.69.63Z" />
      </svg>
    </a>
  )
}
