import express from 'express'
import {
  createOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
  deleteOrder,
  trackOrder,
  getOrdersSummary,
} from '../controllers/orderController.js'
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

router.get('/:id', authenticate, asyncHandler(getOrderById))

// Захиалгын төлөв шинэчлэх, устгах — зөвхөн админ
router.put('/:id', authenticate, requireAdmin, asyncHandler(updateOrderStatus))
router.delete('/:id', authenticate, requireAdmin, asyncHandler(deleteOrder))

export default router
