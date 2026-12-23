import express from 'express'
import {
  createOrder,
  createManualOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
  deleteOrder,
  trackOrder,
  getOrdersSummary,
} from '../controllers/orderController.js'
import {
  saveAbandonedCheckout,
  getAbandonedCheckouts,
  markAbandonedContacted,
  deleteAbandonedCheckout,
} from '../controllers/abandonedController.js'
import rateLimit from 'express-rate-limit'
import { authenticate, requireAdmin, optionalAuthenticate } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = express.Router()

// Захиалгын payload (харилцагчийн мэдээлэл + сагсны бараанууд) жижиг байдаг.
router.use(express.json({ limit: '100kb' }))

// Захиалга нэвтрэлгүйгээр ч өгөх боломжтой (зочин захиалга), гэхдээ нэвтэрсэн бол user_id холбоно.
router.post('/', optionalAuthenticate, asyncHandler(createOrder))

// Захиалгын жагсаалт харахын тулд нэвтэрсэн байх ёстой (өөрийнхөө захиалгыг харна, админ бол бүгдийг)
router.get('/', authenticate, asyncHandler(getOrders))

// Зочин захиалгаа дугаар + утасны дугаараараа хянах — нэвтрэх шаардлагагүй.
// "/:id"-ээс ӨМНӨ бүртгэгдсэн байх ёстой, эс бөгөөс "track" гэдгийг id гэж уншина.
router.get('/track', asyncHandler(trackOrder))

// Админ: шинэ захиалгын мэдэгдэлд зориулсан товч мэдээлэл ("/:id"-ээс өмнө байх ёстой).
router.get('/admin/summary', authenticate, requireAdmin, asyncHandler(getOrdersSummary))

// Дутуу орхисон захиалга — захиалгын хуудаснаас утас бичигдэхэд хадгална ("/:id"-ээс өмнө).
const abandonedLimiter = rateLimit({ windowMs: 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false })
router.post('/abandoned', abandonedLimiter, asyncHandler(saveAbandonedCheckout))
router.get('/abandoned', authenticate, requireAdmin, asyncHandler(getAbandonedCheckouts))
router.put('/abandoned/:id', authenticate, requireAdmin, asyncHandler(markAbandonedContacted))
router.delete('/abandoned/:id', authenticate, requireAdmin, asyncHandler(deleteAbandonedCheckout))

// Админ: чат, утсаар авсан захиалгыг гараар бүртгэх.
router.post('/manual', authenticate, requireAdmin, asyncHandler(createManualOrder))

router.get('/:id', authenticate, asyncHandler(getOrderById))

// Захиалгын төлөв шинэчлэх, устгах — зөвхөн админ
router.put('/:id', authenticate, requireAdmin, asyncHandler(updateOrderStatus))
router.delete('/:id', authenticate, requireAdmin, asyncHandler(deleteOrder))

export default router
