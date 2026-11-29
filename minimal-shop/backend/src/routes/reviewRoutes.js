import express from 'express'
import { deleteReview } from '../controllers/reviewController.js'
import { authenticate, requireAdmin } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = express.Router()

// Зөвхөн админ — зохисгүй/спам сэтгэгдлийг устгах.
router.delete('/:id', authenticate, requireAdmin, asyncHandler(deleteReview))

export default router
