import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function ProtectedAdminRoute() {
  const { user, isAdmin } = useAuth()
  const location = useLocation()

  // Нэвтэрсний дараа яг энэ admin хуудас руу буцаана.
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (!isAdmin) return <Navigate to="/" replace />

  return <Outlet />
}
