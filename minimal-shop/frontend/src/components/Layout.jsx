import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import api from '../utils/api'
import Header from './Header'
import Footer from './Footer'

export default function Layout() {
  const [logoImage, setLogoImage] = useState('')

  useEffect(() => {
    let active = true
    api
      .get('/settings')
      .then(({ data }) => {
        if (active && data.settings?.logoImage) setLogoImage(data.settings.logoImage)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="min-h-screen flex flex-col">
      <Header logoImage={logoImage} />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer logoImage={logoImage} />
    </div>
  )
}
