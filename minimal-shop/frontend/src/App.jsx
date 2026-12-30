import { useEffect } from 'react'
import { Routes, Route, useLocation, useNavigationType } from 'react-router-dom'
import Layout from './components/Layout'
import AdminLayout from './components/AdminLayout'
import ProtectedAdminRoute from './components/ProtectedAdminRoute'

import HomePage from './pages/HomePage'
import ProductsPage from './pages/ProductsPage'
import ProductDetailPage from './pages/ProductDetailPage'
import ComboPage from './pages/ComboPage'
import CartPage from './pages/CartPage'
import CheckoutPage from './pages/CheckoutPage'
import OrderConfirmationPage from './pages/OrderConfirmationPage'
import TrackOrderPage from './pages/TrackOrderPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import ProfilePage from './pages/ProfilePage'
import AboutPage from './pages/AboutPage'
import ManuulHomePage from './pages/ManuulHomePage'
import { HOME_BRAND } from './config/shop'
import ContactPage from './pages/ContactPage'

import AdminDashboardPage from './pages/admin/AdminDashboardPage'
import AdminProductsPage from './pages/admin/AdminProductsPage'
import AdminProductFormPage from './pages/admin/AdminProductFormPage'
import AdminOrdersPage from './pages/admin/AdminOrdersPage'
import AdminOrderVoucherPage from './pages/admin/AdminOrderVoucherPage'
import AdminManualVoucherPage from './pages/admin/AdminManualVoucherPage'
import AdminSettingsPage from './pages/admin/AdminSettingsPage'
import AdminPromoPage from './pages/admin/AdminPromoPage'
import AdminCombosPage from './pages/admin/AdminCombosPage'
import AdminAbandonedPage from './pages/admin/AdminAbandonedPage'
import AdminManualOrderPage from './pages/admin/AdminManualOrderPage'
import AdminBulkPage from './pages/admin/AdminBulkPage'
import AdminProfitPage from './pages/admin/AdminProfitPage'
import BulkOrderPage from './pages/BulkOrderPage'
import { trackPageView } from './utils/analytics'
import NotFoundPage from './pages/NotFoundPage'

export default function App() {
  const location = useLocation()
  const navigationType = useNavigationType()

  // Шинэ хуудас руу шилжихэд дээрээс нь харуулна. "Буцах" (POP) үед хөтөч өмнөх
  // байрлалыг сэргээх тул хөндөхгүй; #anchor-той холбоос өөрөө гүйлгэнэ.
  useEffect(() => {
    if (navigationType !== 'POP' && !location.hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [location.pathname, location.search, location.hash, navigationType])

  useEffect(() => {
    trackPageView(location.pathname + location.search)
  }, [location.pathname, location.search])

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/products/:id" element={<ProductDetailPage />} />
        <Route path="/combo/:id" element={<ComboPage />} />
        <Route path="/bulk" element={<BulkOrderPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/order-confirmation/:orderId" element={<OrderConfirmationPage />} />
        <Route path="/track-order" element={<TrackOrderPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        {HOME_BRAND.enabled && <Route path={HOME_BRAND.path} element={<ManuulHomePage />} />}
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route path="/admin" element={<ProtectedAdminRoute />}>
        <Route element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="products/new" element={<AdminProductFormPage />} />
          <Route path="products/:id/edit" element={<AdminProductFormPage />} />
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="orders/new" element={<AdminManualOrderPage />} />
          <Route path="profit" element={<AdminProfitPage />} />
          <Route path="voucher" element={<AdminManualVoucherPage />} />
          <Route path="promo" element={<AdminPromoPage />} />
          <Route path="combos" element={<AdminCombosPage />} />
          <Route path="abandoned" element={<AdminAbandonedPage />} />
          <Route path="bulk" element={<AdminBulkPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>
        <Route path="orders/:id/voucher" element={<AdminOrderVoucherPage />} />
      </Route>
    </Routes>
  )
}
