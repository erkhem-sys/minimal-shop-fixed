import express from 'express'
import { deleteReview, getLatestReviews, serveReviewImage } from '../controllers/reviewController.js'
import { authenticate, requireAdmin } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = express.Router()

// Нийтэд нээлттэй — нүүр хуудасны сэтгэгдлийн хэсэг.
router.get('/latest', asyncHandler(getLatestReviews))
router.get('/:id/images/:index', asyncHandler(serveReviewImage))

// Зөвхөн админ — зохисгүй/спам сэтгэгдлийг устгах.
router.delete('/:id', authenticate, requireAdmin, asyncHandler(deleteReview))

export default router
