import express from 'express'
import rateLimit from 'express-rate-limit'
import { recordVisit, getVisitReport, recordFunnelEvent, getFunnelReport } from '../controllers/visitController.js'
import { authenticate, requireAdmin } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = express.Router()

// Зочин бүр сессэд нэг л удаа бүртгэгддэг тул нэг IP-ээс минутанд 20 хангалттай.
const visitLimiter = rateLimit({ windowMs: 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false })

router.post('/', visitLimiter, express.json({ limit: '4kb' }), asyncHandler(recordVisit))
router.get('/report', authenticate, requireAdmin, asyncHandler(getVisitReport))

// Funnel event (бараа үзсэн, сагсанд нэмсэн, захиалга эхлүүлсэн) — сессэд барааны
// тоогоор давтагдана, тиймээс visit-ээс илүү өгөөмөр хязгаартай.
const eventLimiter = rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false })
router.post('/event', eventLimiter, express.json({ limit: '2kb' }), asyncHandler(recordFunnelEvent))
router.get('/funnel', authenticate, requireAdmin, asyncHandler(getFunnelReport))

export default router
