import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useShop } from '../hooks/useShop'
import { SHOP_TAGLINE, HOME_BRAND } from '../config/shop'
import Header from './Header'
import Footer from './Footer'
import SeasonalSnow from './SeasonalSnow'
import MessengerButton from './MessengerButton'
import CartToast from './CartToast'
import MobileTabBar from './MobileTabBar'

// Хөтчийн таб болон Google-д харагдах хуудасны гарчиг. Бараа болон combo-ийн
// хуудас өөрийн гарчгийг (барааны нэр) өөрөө тохируулна.
const PAGE_TITLES = {
  '/products': 'Бүх бараа',
  '/bulk': 'Байгууллагын захиалга',
  '/cart': 'Сагс',
  '/checkout': 'Захиалга баталгаажуулах',
  '/track-order': 'Захиалга хянах',
  '/login': 'Нэвтрэх',
  '/register': 'Бүртгүүлэх',
  '/forgot-password': 'Нууц үг сэргээх',
  '/reset-password': 'Нууц үг сэргээх',
  '/profile': 'Миний мэдээлэл',
  '/about': 'Бидний тухай',
  '/contact': 'Холбоо барих',
  '/saved': 'Хадгалсан бараа',
  '/delivery': 'Хүргэлт ба буцаалт',
}

export default function Layout() {
  const { pathname } = useLocation()
  const { shopName, logoImage, messengerUrl, announcement } = useShop()

  useEffect(() => {
    // Бараа, combo, Manuul Home хуудас гарчгаа өөрөө тохируулна.
    if (/^\/(products|combo)\/[^/]+/.test(pathname) || pathname === HOME_BRAND.path) return
    if (pathname === '/') document.title = `${shopName} — ${SHOP_TAGLINE}`
    else if (pathname.startsWith('/order-confirmation')) document.title = `Захиалга баталгаажлаа | ${shopName}`
    else document.title = `${PAGE_TITLES[pathname] || 'Хуудас олдсонгүй'} | ${shopName}`
  }, [pathname, shopName])

  return (
    <div className="min-h-screen flex flex-col">
      <SeasonalSnow />
      {announcement && (
        <div className="bg-ink text-white text-center text-[11px] sm:text-sm font-medium px-3 py-2 leading-snug [text-wrap:balance]">
          {announcement}
        </div>
      )}
      <Header logoImage={logoImage} />
      <CartToast />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer logoImage={logoImage} />
      <MessengerButton url={messengerUrl} />
      <MobileTabBar messengerUrl={messengerUrl} />
    </div>
  )
}
