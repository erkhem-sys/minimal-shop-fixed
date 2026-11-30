import express from 'express'
import { getSettings, updateSettings, getLogoSetting } from '../controllers/settingsController.js'
import { authenticate, requireAdmin } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = express.Router()

// Нийтэд нээлттэй — нүүр хуудас энэ эндпойнтоос hero зураг/текстээ уншина.
router.get('/', asyncHandler(getSettings))

// Header/Footer/AdminLayout-д зориулсан хөнгөн эндпойнт (зөвхөн лого).
router.get('/logo', asyncHandler(getLogoSetting))

// heroImage/qrImage base64 байж болох (хоёулаа нэг дор илгээгдэж болзошгүй) тул
// том хязгаартай, гэхдээ зөвхөн authenticate/requireAdmin давсны дараа л энэ
// parser ажиллана.
router.put('/', authenticate, requireAdmin, express.json({ limit: '20mb' }), asyncHandler(updateSettings))

export default router
