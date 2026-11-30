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
      .get('/settings/logo')
      .then(({ data }) => {
        if (active && data.logoImage) setLogoImage(data.logoImage)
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
