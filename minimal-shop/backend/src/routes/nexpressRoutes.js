import express from 'express'
import rateLimit from 'express-rate-limit'
import { authenticate, requireAdmin } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import {
  getNexpressInfo,
  testNexpress,
  quoteOrder,
  sendOrder,
  refreshOrder,
  nexpressCallback,
} from '../controllers/nexpressController.js'

const router = express.Router()
router.use(express.json({ limit: '50kb' }))

// Nexpress-ийн төлөвийн мэдэгдэл (нэвтрэлтгүй — controller нь Nexpress-ээс дахин шалгана).
const callbackLimiter = rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false })
router.post('/callback', callbackLimiter, asyncHandler(nexpressCallback))

// Админ: тохиргоо харах, холболт шалгах, захиалга илгээх / төлөв шинэчлэх.
router.get('/info', authenticate, requireAdmin, getNexpressInfo)
router.post('/test', authenticate, requireAdmin, asyncHandler(testNexpress))
router.post('/orders/:id/quote', authenticate, requireAdmin, asyncHandler(quoteOrder))
router.post('/orders/:id/send', authenticate, requireAdmin, asyncHandler(sendOrder))
router.post('/orders/:id/refresh', authenticate, requireAdmin, asyncHandler(refreshOrder))

export default router
