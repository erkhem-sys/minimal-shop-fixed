import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import api from '../utils/api'
import Header from './Header'
import Footer from './Footer'
import SeasonalSnow from './SeasonalSnow'
import MessengerButton from './MessengerButton'

export default function Layout() {
  const [logoImage, setLogoImage] = useState('')
  const [messengerUrl, setMessengerUrl] = useState('')

  useEffect(() => {
    let active = true
    api
      .get('/settings/logo')
      .then(({ data }) => {
        if (!active) return
        if (data.logoImage) setLogoImage(data.logoImage)
        if (data.messengerUrl) setMessengerUrl(data.messengerUrl)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="min-h-screen flex flex-col">
      <SeasonalSnow />
      <Header logoImage={logoImage} />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer logoImage={logoImage} />
      <MessengerButton url={messengerUrl} />
    </div>
  )
}
