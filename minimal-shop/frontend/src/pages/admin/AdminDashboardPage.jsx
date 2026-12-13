import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Loader2 } from 'lucide-react'
import api from '../../utils/api'
import RevenueChart from '../../components/admin/RevenueChart'
import SalesReport from '../../components/admin/SalesReport'
import TrafficSources from '../../components/admin/TrafficSources'
import StockAlertsPanel from '../../components/admin/StockAlertsPanel'

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null)
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function fetchStats() {
      try {
        const [productsRes, ordersRes] = await Promise.all([
          api.get('/products'),
          api.get('/orders'),
        ])
        if (!active) return
        const products = productsRes.data.products || []
        const fetchedOrders = ordersRes.data.orders || []
        const lowStock = products.filter((p) => p.stock <= 5)
        setOrders(fetchedOrders)
        setStats({ lowStock })
      } catch {
        if (active) setStats({ lowStock: [] })
      } finally {
        if (active) setLoading(false)
      }
    }
    fetchStats()
    return () => {
      active = false
    }
  }, [])

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-clay">
        <Loader2 size={16} className="animate-spin" /> Уншиж байна...
      </div>
    )
  }

  return (
    <div>
      <h1 className="font-display font-bold text-2xl mb-8">Хянах самбар</h1>

      <StockAlertsPanel />

      <SalesReport orders={orders} />

      <TrafficSources />

      <div className="mb-10">
        {/* Цуцлагдсан захиалга орлогод тооцогдохгүй. */}
        <RevenueChart orders={orders.filter((o) => o.status !== 'cancelled')} />
      </div>

      {stats.lowStock.length > 0 && (
        <div className="bg-white border border-rule rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle size={16} className="text-rust" />
            <p className="font-medium text-sm">Үлдэгдэл багатай бараа</p>
          </div>
          <ul className="space-y-2">
            {stats.lowStock.map((p) => (
              <li key={p.id} className="flex justify-between text-sm">
                <Link to={`/admin/products/${p.id}/edit`} className="hover:text-navy">{p.name}</Link>
                <span className="text-rust font-medium">{p.stock} үлдсэн</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
