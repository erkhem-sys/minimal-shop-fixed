import express from 'express'
import { triggerBackup } from '../controllers/backupController.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = express.Router()

// Token-оор хамгаалагдсан, гадны cron үйлчилгээнээс дуудагдахад зориулагдсан.
router.get('/', asyncHandler(triggerBackup))

export default router
