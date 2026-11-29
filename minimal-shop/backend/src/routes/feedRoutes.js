import express from 'express'
import { serveFacebookFeed } from '../controllers/feedController.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = express.Router()

router.get('/facebook.csv', asyncHandler(serveFacebookFeed))

export default router
