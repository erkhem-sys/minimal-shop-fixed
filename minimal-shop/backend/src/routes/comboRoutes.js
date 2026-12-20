import express from 'express'
import { getActiveCombos, listCombos, createCombo, updateCombo, deleteCombo } from '../controllers/comboController.js'
import { authenticate, requireAdmin } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = express.Router()
router.use(express.json({ limit: '10kb' }))

router.get('/', asyncHandler(getActiveCombos))
router.get('/admin', authenticate, requireAdmin, asyncHandler(listCombos))
router.post('/', authenticate, requireAdmin, asyncHandler(createCombo))
router.put('/:id', authenticate, requireAdmin, asyncHandler(updateCombo))
router.delete('/:id', authenticate, requireAdmin, asyncHandler(deleteCombo))

export default router
