import express from 'express'
import {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../controllers/productController.js'
import { getProductReviews, createReview } from '../controllers/reviewController.js'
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

// Нийтэд нээлттэй
router.get('/', asyncHandler(getProducts))
router.get('/:id', optionalAuthenticate, asyncHandler(getProductById))
router.get('/:id/image', asyncHandler(serveProductMainImage))
router.get('/:id/thumb', asyncHandler(serveProductThumb))
router.get('/:id/images/:index', asyncHandler(serveProductGalleryImage))

// Сэтгэгдэл — жагсаалт нийтэд нээлттэй, бичихэд нэвтрэх заавал биш (зочин нэрээ бичиж болно)
router.get('/:productId/reviews', asyncHandler(getProductReviews))
router.post('/:productId/reviews', optionalAuthenticate, express.json({ limit: '50kb' }), asyncHandler(createReview))

// Зөвхөн админ
router.post('/', authenticate, requireAdmin, parseLargeJson, asyncHandler(createProduct))
router.put('/:id', authenticate, requireAdmin, parseLargeJson, asyncHandler(updateProduct))
router.delete('/:id', authenticate, requireAdmin, asyncHandler(deleteProduct))

export default router
