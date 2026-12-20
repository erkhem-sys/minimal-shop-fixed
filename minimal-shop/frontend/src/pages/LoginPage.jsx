import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Loader2, LogIn } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function LoginPage() {
  const { login, loading, error, sessionExpired } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = typeof location.state?.from === 'string' ? location.state.from : ''
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    const result = await login(email, password)
    if (!result.success) return
    if (from) navigate(from, { replace: true })
    else navigate(result.user?.role === 'admin' ? '/admin' : '/profile')
  }

  return (
    <div className="max-w-md mx-auto px-5 py-16">
      <p className="eyebrow mb-4"><span className="eyebrow-dot" />Тавтай морил</p>
      <h1 className="font-display font-bold text-2xl mb-8">Нэвтрэх</h1>

      {sessionExpired && (
        <p className="mb-6 rounded-xl bg-rust-light text-rust text-sm px-4 py-3">
          Нэвтрэлтийн хугацаа дууссан тул дахин нэвтэрнэ үү.
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          type="email"
          required
          placeholder="Имэйл хаяг"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="input-field"
        />
        <input
          type="password"
          required
          placeholder="Нууц үг"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="input-field"
        />

        {error && <p className="text-sm text-rust">{error}</p>}

        <button type="submit" disabled={loading} className="btn-primary w-full justify-center">
          {loading ? <Loader2 size={15} className="animate-spin" /> : <LogIn size={15} />}
          {loading ? 'Нэвтэрж байна...' : 'Нэвтрэх'}
        </button>
      </form>

      <p className="text-sm text-center mt-4">
        <Link to="/forgot-password" className="text-navy font-medium hover:underline">
          Нууц үг мартсан уу?
        </Link>
      </p>

      <p className="text-sm text-clay text-center mt-6">
        Бүртгэлгүй юу?{' '}
        <Link to="/register" className="text-navy font-medium hover:underline">
          Бүртгүүлэх
        </Link>
      </p>
    </div>
  )
}
