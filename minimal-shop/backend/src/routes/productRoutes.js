import express from 'express'
import {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getRecommendations,
} from '../controllers/productController.js'
import { createStockAlert, getStockAlerts, markStockAlertNotified } from '../controllers/stockAlertController.js'
import rateLimit from 'express-rate-limit'
import { getProductReviews, createReview } from '../controllers/reviewController.js'
import { getProductSocialProof, getBestSellers } from '../controllers/socialProofController.js'
import {
  serveProductThumb,
  serveProductMainImage,
  serveProductGalleryImage,
} from '../controllers/imageController.js'
import { authenticate, requireAdmin, optionalAuthenticate } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = express.Router()

// Зураг base64 хэлбэрээр дамждаг тул (6 зураг хүртэл) энэ router-т л том
// хязгаартай JSON parser хэрэгтэй. authenticate/requireAdmin-ийн ДАРАА байрлуулснаар
// эрхгүй хүсэлт том body-г бүрэн уншиж/задлахаас өмнө шууд цуцлагдана.
const parseLargeJson = express.json({ limit: '20mb' })

// "Бараа ирэхэд мэдэгдэх" маягтыг spam-аас хамгаална.
// Сэтгэгдэл (зурагтай байж болно) — spam, том хүсэлтээр дарахаас хамгаална.
const reviewLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 6,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Хэт олон сэтгэгдэл илгээлээ. Түр хүлээгээд дахин оролдоно уу.' },
})
const stockAlertLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false })

// Нийтэд нээлттэй
router.get('/', asyncHandler(getProducts))
// "/:id"-ээс ӨМНӨ бүртгэгдэх ёстой.
router.get('/recommendations', asyncHandler(getRecommendations))
router.get('/best-sellers', asyncHandler(getBestSellers))
router.get('/stock-alerts', authenticate, requireAdmin, asyncHandler(getStockAlerts))
router.put('/stock-alerts/:alertId/notified', authenticate, requireAdmin, asyncHandler(markStockAlertNotified))
router.get('/:id', optionalAuthenticate, asyncHandler(getProductById))
router.get('/:id/image', asyncHandler(serveProductMainImage))
router.get('/:id/thumb', asyncHandler(serveProductThumb))
router.get('/:id/social-proof', asyncHandler(getProductSocialProof))
router.get('/:id/images/:index', asyncHandler(serveProductGalleryImage))

// Сэтгэгдэл — жагсаалт нийтэд нээлттэй, бичихэд нэвтрэх заавал биш (зочин нэрээ бичиж болно)
router.get('/:productId/reviews', asyncHandler(getProductReviews))
router.post('/:id/stock-alert', stockAlertLimiter, express.json({ limit: '10kb' }), asyncHandler(createStockAlert))
router.post('/:productId/reviews', reviewLimiter, optionalAuthenticate, express.json({ limit: '8mb' }), asyncHandler(createReview))

// Зөвхөн админ
router.post('/', authenticate, requireAdmin, parseLargeJson, asyncHandler(createProduct))
router.put('/:id', authenticate, requireAdmin, parseLargeJson, asyncHandler(updateProduct))
router.delete('/:id', authenticate, requireAdmin, asyncHandler(deleteProduct))

export default router
