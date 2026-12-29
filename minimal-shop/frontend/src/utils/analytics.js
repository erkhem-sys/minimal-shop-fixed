// Google Analytics (GA4) болон Facebook Pixel — хоёулаа орчны хувьсагч
// (VITE_GA_MEASUREMENT_ID, VITE_FB_PIXEL_ID) тохируулаагүй үед chimeeguideer
// алгасна (локал хөгжүүлэлтэд ID шаардлагагүй).

import { logFunnelEvent } from './trafficSource'

const GA_ID = import.meta.env.VITE_GA_MEASUREMENT_ID
// Meta Pixel нь зөвхөн жинхэнэ домэйн дээр ажиллана — локал/тест (headless)
// орчноос хуурамч event илгээгдэж зар сурталчилгааны өгөгдөл бохирдохгүй.
const HOST = typeof window !== 'undefined' ? window.location.hostname : ''
const IS_REAL_VISIT =
  Boolean(HOST) && HOST !== 'localhost' && HOST !== '127.0.0.1' && !navigator.webdriver
const IS_MANUUL = IS_REAL_VISIT && HOST.endsWith('minimalheregleeshop.com')
// Manuul Gear-ийн Meta Pixel (Boost зар үүнтэй холбогдсон). Бусад дэлгүүр
// өөрийн Pixel-ийг VITE_FB_PIXEL_ID-ээр тавина — Manuul-ийнх руу хэзээ ч илгээхгүй.
const FB_PIXEL_ID = IS_MANUUL
  ? '1645008566753933'
  : (IS_REAL_VISIT && import.meta.env.VITE_FB_PIXEL_ID) || null
// Хуучин "Minimal Shop Website" Pixel — өмнөх өгөгдөлтэй тул Manuul дээр үргэлжлүүлэн илгээнэ.
const FB_PIXEL_ID_LEGACY = IS_MANUUL ? '1368941812089935' : null

let initialized = false

export function initAnalytics() {
  if (initialized) return
  initialized = true

  if (GA_ID) {
    const script = document.createElement('script')
    script.async = true
    script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`
    document.head.appendChild(script)

    window.dataLayer = window.dataLayer || []
    window.gtag = function gtag() {
      window.dataLayer.push(arguments)
    }
    window.gtag('js', new Date())
    // Бид маршрутын өөрчлөлт бүрийг өөрсдөө trackPageView-ээр илгээдэг тул
    // gtag-ийн автомат page_view-ийг унтраана (давхардуулахгүйн тулд).
    window.gtag('config', GA_ID, { send_page_view: false })
  }

  if (FB_PIXEL_ID) {
    /* eslint-disable */
    ;(function (f, b, e, v, n, t, s) {
      if (f.fbq) return
      n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments)
      }
      if (!f._fbq) f._fbq = n
      n.push = n
      n.loaded = true
      n.version = '2.0'
      n.queue = []
      t = b.createElement(e)
      t.async = true
      t.src = v
      s = b.getElementsByTagName(e)[0]
      s.parentNode.insertBefore(t, s)
    })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js')
    /* eslint-enable */
    window.fbq('init', FB_PIXEL_ID)
    if (FB_PIXEL_ID_LEGACY) window.fbq('init', FB_PIXEL_ID_LEGACY)
  }
}

export function trackPageView(path) {
  if (GA_ID && window.gtag) {
    window.gtag('event', 'page_view', { page_path: path })
  }
  if (FB_PIXEL_ID && window.fbq) {
    window.fbq('track', 'PageView')
  }
}

export function trackAddToCart(product, quantity = 1) {
  logFunnelEvent('add_to_cart', product.id)
  const value = Number(product.price) * quantity
  if (GA_ID && window.gtag) {
    window.gtag('event', 'add_to_cart', {
      currency: 'MNT',
      value,
      items: [{ item_id: product.id, item_name: product.name, price: product.price, quantity }],
    })
  }
  if (FB_PIXEL_ID && window.fbq) {
    window.fbq('track', 'AddToCart', {
      content_ids: [product.id],
      content_name: product.name,
      content_type: 'product',
      value,
      currency: 'MNT',
    })
  }
}

// Messenger-ээр захиалах/асуух товч дарсан — чатаар захиалдаг хүмүүсийг Meta тоолж сурна.
export function trackContact(contentName = '') {
  if (GA_ID && window.gtag) window.gtag('event', 'contact', { method: 'messenger', content_name: contentName })
  if (FB_PIXEL_ID && window.fbq) window.fbq('track', 'Contact', { content_name: contentName })
}

// Байгууллагын захиалгын хүсэлт илгээсэн — Meta-д "Lead".
export function trackLead(contentName = '') {
  if (GA_ID && window.gtag) window.gtag('event', 'generate_lead', { content_name: contentName })
  if (FB_PIXEL_ID && window.fbq) window.fbq('track', 'Lead', { content_name: contentName })
}

export function trackViewContent(product) {
  if (!product) return
  logFunnelEvent('view_product', product.id)
  const value = Number(product.price) || 0
  if (GA_ID && window.gtag) {
    window.gtag('event', 'view_item', {
      currency: 'MNT',
      value,
      items: [{ item_id: product.id, item_name: product.name, price: product.price }],
    })
  }
  if (FB_PIXEL_ID && window.fbq) {
    window.fbq('track', 'ViewContent', {
      content_ids: [product.id],
      content_name: product.name,
      content_type: 'product',
      value,
      currency: 'MNT',
    })
  }
}

export function trackInitiateCheckout(items, value) {
  if (!items?.length) return
  logFunnelEvent('begin_checkout')
  if (GA_ID && window.gtag) {
    window.gtag('event', 'begin_checkout', { currency: 'MNT', value })
  }
  if (FB_PIXEL_ID && window.fbq) {
    window.fbq('track', 'InitiateCheckout', {
      content_ids: items.map((i) => i.id),
      content_type: 'product',
      num_items: items.reduce((n, i) => n + (Number(i.quantity) || 0), 0),
      value,
      currency: 'MNT',
    })
  }
}

export function trackPurchase(order) {
  const value = Number(order.total)
  if (GA_ID && window.gtag) {
    window.gtag('event', 'purchase', {
      transaction_id: String(order.id),
      currency: 'MNT',
      value,
    })
  }
  if (FB_PIXEL_ID && window.fbq) {
    const ids = (order.items || []).map((i) => i.product_id).filter(Boolean)
    window.fbq(
      'track',
      'Purchase',
      { value, currency: 'MNT', content_type: 'product', ...(ids.length ? { content_ids: ids } : {}) },
      { eventID: `order-${order.id}` }
    )
  }
}
