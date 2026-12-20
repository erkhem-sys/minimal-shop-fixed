import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import api from '../utils/api'
import Header from './Header'
import Footer from './Footer'
import SeasonalSnow from './SeasonalSnow'
import MessengerButton from './MessengerButton'

// Хөтчийн таб болон Google-д харагдах хуудасны гарчиг. Барааны хуудас
// өөрийн гарчгийг (барааны нэр) өөрөө тохируулна.
const PAGE_TITLES = {
  '/': 'Manuul Gear — Зөв хэрэгсэл, хялбар амьдрал',
  '/products': 'Бүх бараа | Manuul Gear',
  '/cart': 'Сагс | Manuul Gear',
  '/checkout': 'Захиалга баталгаажуулах | Manuul Gear',
  '/track-order': 'Захиалга хянах | Manuul Gear',
  '/login': 'Нэвтрэх | Manuul Gear',
  '/register': 'Бүртгүүлэх | Manuul Gear',
  '/forgot-password': 'Нууц үг сэргээх | Manuul Gear',
  '/reset-password': 'Нууц үг сэргээх | Manuul Gear',
  '/profile': 'Миний мэдээлэл | Manuul Gear',
  '/about': 'Бидний тухай | Manuul Gear',
  '/contact': 'Холбоо барих | Manuul Gear',
}

export default function Layout() {
  const { pathname } = useLocation()

  useEffect(() => {
    if (/^\/products\/[^/]+/.test(pathname)) return
    if (pathname.startsWith('/order-confirmation')) document.title = 'Захиалга баталгаажлаа | Manuul Gear'
    else document.title = PAGE_TITLES[pathname] || 'Хуудас олдсонгүй | Manuul Gear'
  }, [pathname])

  const [logoImage, setLogoImage] = useState('')
  const [messengerUrl, setMessengerUrl] = useState('')
  const [announcement, setAnnouncement] = useState('')

  useEffect(() => {
    let active = true
    api
      .get('/settings/logo')
      .then(({ data }) => {
        if (!active) return
        if (data.logoImage) setLogoImage(data.logoImage)
        if (data.messengerUrl) setMessengerUrl(data.messengerUrl)
        if (data.announcement) setAnnouncement(data.announcement)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="min-h-screen flex flex-col">
      <SeasonalSnow />
      {announcement && (
        <div className="bg-rust text-white text-center text-xs sm:text-sm font-medium px-4 py-2 tracking-wide">
          {announcement}
        </div>
      )}
      <Header logoImage={logoImage} />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer logoImage={logoImage} />
      <MessengerButton url={messengerUrl} />
    </div>
  )
}
