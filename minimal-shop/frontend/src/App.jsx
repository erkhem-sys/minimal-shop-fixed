import { Suspense, lazy, useEffect } from 'react'
import { Routes, Route, useLocation, useNavigationType } from 'react-router-dom'
import Layout from './components/Layout'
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
import SavedPage from './pages/SavedPage'
import DeliveryPage from './pages/DeliveryPage'
import PrivacyPage from './pages/PrivacyPage'

import BulkOrderPage from './pages/BulkOrderPage'
import { trackPageView } from './utils/analytics'
import NotFoundPage from './pages/NotFoundPage'

// Admin хэсгийг зөвхөн admin нээхэд татна — худалдан авагчийн сайт хөнгөн, хурдан ачаална.
const AdminLayout = lazy(() => import('./components/AdminLayout'))
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'))
const AdminProductsPage = lazy(() => import('./pages/admin/AdminProductsPage'))
const AdminProductFormPage = lazy(() => import('./pages/admin/AdminProductFormPage'))
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage'))
const AdminOrderVoucherPage = lazy(() => import('./pages/admin/AdminOrderVoucherPage'))
const AdminManualVoucherPage = lazy(() => import('./pages/admin/AdminManualVoucherPage'))
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage'))
const AdminPromoPage = lazy(() => import('./pages/admin/AdminPromoPage'))
const AdminCombosPage = lazy(() => import('./pages/admin/AdminCombosPage'))
const AdminAbandonedPage = lazy(() => import('./pages/admin/AdminAbandonedPage'))
const AdminManualOrderPage = lazy(() => import('./pages/admin/AdminManualOrderPage'))
const AdminBulkPage = lazy(() => import('./pages/admin/AdminBulkPage'))
const AdminProfitPage = lazy(() => import('./pages/admin/AdminProfitPage'))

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
    <Suspense fallback={<p className="py-24 text-center text-sm text-clay">Уншиж байна...</p>}>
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
        <Route path="/saved" element={<SavedPage />} />
        <Route path="/delivery" element={<DeliveryPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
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
    </Suspense>
  )
}
