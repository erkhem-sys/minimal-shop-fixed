import express from 'express'
import { getSettings, updateSettings, getLogoSetting, getAdminSettings } from '../controllers/settingsController.js'
import { serveSettingImage, serveHeroImage } from '../controllers/imageController.js'
import { authenticate, requireAdmin } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = express.Router()

// Нийтэд нээлттэй — нүүр хуудас энэ эндпойнтоос hero зураг/текстээ уншина.
router.get('/', asyncHandler(getSettings))

// Header/Footer/AdminLayout-д зориулсан хөнгөн эндпойнт (зөвхөн лого).
router.get('/logo', asyncHandler(getLogoSetting))

// Тохиргооны зургууд (cache хийгдэнэ). Гарын үсгийг эндээс өгөхгүй.
router.get('/image/:key', asyncHandler(serveSettingImage))
router.get('/hero/:index', asyncHandler(serveHeroImage))

router.get('/admin', authenticate, requireAdmin, asyncHandler(getAdminSettings))

// heroImage/qrImage base64 байж болох (хоёулаа нэг дор илгээгдэж болзошгүй) тул
// том хязгаартай, гэхдээ зөвхөн authenticate/requireAdmin давсны дараа л энэ
// parser ажиллана.
router.put('/', authenticate, requireAdmin, express.json({ limit: '20mb' }), asyncHandler(updateSettings))

export default router
