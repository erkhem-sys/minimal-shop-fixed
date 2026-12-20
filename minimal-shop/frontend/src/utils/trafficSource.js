import api from './api'

// Зочин сайт руу хаанаас ирснийг (Facebook, Google, Instagram, шууд г.м.)
// тодорхойлж, сессэд нэг удаа backend-д бүртгэнэ. Захиалга өгөхөд сүүлд
// ирсэн (шууд биш) эх сурвалжийг захиалгад хавсаргана.

const VISITOR_KEY = 'visitor-id'
const SESSION_KEY = 'visit-logged'
const ATTRIBUTION_KEY = 'traffic-attribution'
const ATTRIBUTION_DAYS = 30

const SOURCE_ALIASES = { fb: 'facebook', ig: 'instagram', insta: 'instagram', tt: 'tiktok', yt: 'youtube', m: 'messenger' }

const REFERRER_RULES = [
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)messenger\.com$/, 'messenger'],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, 'facebook'],
  [/(^|\.)google\.[a-z.]+$/, 'google'],
  [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
  [/(^|\.)(t\.co|x\.com|twitter\.com)$/, 'twitter'],
  [/(^|\.)bing\.com$/, 'bing'],
]

function cleanKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 40)
}

function referrerHost() {
  try {
    if (!document.referrer) return ''
    const host = new URL(document.referrer).hostname.replace(/^www\./, '')
    return host === window.location.hostname.replace(/^www\./, '') ? '' : host
  } catch {
    return ''
  }
}

function detectDevice() {
  const ua = navigator.userAgent || ''
  if (/iPad|Tablet/i.test(ua)) return 'tablet'
  if (/Mobi|Android|iPhone/i.test(ua)) return 'mobile'
  return 'desktop'
}

export function detectSource(search = window.location.search) {
  const params = new URLSearchParams(search)
  const host = referrerHost()
  const utmSource = cleanKey(params.get('utm_source'))
  const medium = cleanKey(params.get('utm_medium'))
  const campaign = (params.get('utm_campaign') || '').trim().slice(0, 100)

  let source = ''
  if (utmSource) source = SOURCE_ALIASES[utmSource] || utmSource
  if (!source && host) source = REFERRER_RULES.find(([re]) => re.test(host))?.[1] || cleanKey(host)
  if (!source && params.has('fbclid')) source = 'facebook'
  if (!source && params.has('gclid')) source = 'google'

  return {
    source: source || 'direct',
    medium: medium || (params.has('gclid') ? 'cpc' : ''),
    campaign,
    referrerHost: host,
  }
}

function getVisitorId() {
  try {
    let id = window.localStorage.getItem(VISITOR_KEY)
    if (!id) {
      id = (crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`).slice(0, 40)
      window.localStorage.setItem(VISITOR_KEY, id)
    }
    return id
  } catch {
    return ''
  }
}

// Сайт ачаалагдахад нэг удаа дуудна (main.jsx).
export function trackVisit() {
  try {
    if (navigator.webdriver) return
    if (window.location.pathname.startsWith('/admin')) return
    if (window.sessionStorage.getItem(SESSION_KEY)) return
    window.sessionStorage.setItem(SESSION_KEY, '1')

    const detected = detectSource()
    if (detected.source !== 'direct') {
      window.localStorage.setItem(
        ATTRIBUTION_KEY,
        JSON.stringify({ source: detected.source, campaign: detected.campaign, at: Date.now() })
      )
    }

    api
      .post('/visits', {
        ...detected,
        visitorId: getVisitorId(),
        landingPath: window.location.pathname.slice(0, 200),
        device: detectDevice(),
      })
      .catch(() => {})
  } catch {
    // Хянах боломжгүй бол сайтын ажиллагаанд нөлөөлөхгүй.
  }
}

// Funnel (admin-ы "Хаана хүмүүс гарч байна" тайлан): бараа үзсэн, сагсанд нэмсэн,
// захиалга эхлүүлсэн. Нэг сессэд нэг event+бараа нэг л удаа илгээгдэнэ.
export function logFunnelEvent(event, productId) {
  try {
    if (navigator.webdriver) return
    if (window.location.pathname.startsWith('/admin')) return
    const key = `funnel:${event}:${productId || ''}`
    if (window.sessionStorage.getItem(key)) return
    window.sessionStorage.setItem(key, '1')
    api.post('/visits/event', { event, productId: productId || null, visitorId: getVisitorId() }).catch(() => {})
  } catch {
    // Хянах боломжгүй бол сайтын ажиллагаанд нөлөөлөхгүй.
  }
}

function readCookie(name) {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : ''
}

// Захиалгын payload-д нэмэх мэдээлэл: сүүлийн 30 хоногт ирсэн шууд биш эх сурвалж
// (эс бөгөөс "direct"), зочны ID (funnel), Meta Pixel-ийн cookie (Conversions API).
export function getOrderAttribution() {
  const extra = { visitorId: getVisitorId(), fbp: readCookie('_fbp'), fbc: readCookie('_fbc') }
  try {
    const saved = JSON.parse(window.localStorage.getItem(ATTRIBUTION_KEY) || 'null')
    if (saved && Date.now() - saved.at < ATTRIBUTION_DAYS * 24 * 60 * 60 * 1000) {
      return { source: saved.source, campaign: saved.campaign || '', ...extra }
    }
  } catch {
    // ignore
  }
  return { source: 'direct', campaign: '', ...extra }
}
