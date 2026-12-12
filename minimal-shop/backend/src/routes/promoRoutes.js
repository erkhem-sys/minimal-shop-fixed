import express from 'express'
import rateLimit from 'express-rate-limit'
import { validatePromo, listPromos, createPromo, updatePromo, deletePromo } from '../controllers/promoController.js'
import { authenticate, requireAdmin } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = express.Router()
router.use(express.json({ limit: '10kb' }))

// Код таахыг (brute-force) хүндрүүлэхийн тулд шалгах эндпойнтод тусгай хязгаар.
const validateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Хэт олон оролдлого хийсэн байна. Дараа дахин оролдоно уу.' },
})

router.post('/validate', validateLimiter, asyncHandler(validatePromo))

router.get('/', authenticate, requireAdmin, asyncHandler(listPromos))
router.post('/', authenticate, requireAdmin, asyncHandler(createPromo))
router.put('/:id', authenticate, requireAdmin, asyncHandler(updatePromo))
router.delete('/:id', authenticate, requireAdmin, asyncHandler(deletePromo))

export default router
