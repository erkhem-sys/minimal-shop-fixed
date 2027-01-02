import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import compression from 'compression'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'
import rateLimit from 'express-rate-limit'

import authRoutes from './routes/authRoutes.js'
import productRoutes from './routes/productRoutes.js'
import orderRoutes from './routes/orderRoutes.js'
import uploadRoutes from './routes/uploadRoutes.js'
import settingsRoutes from './routes/settingsRoutes.js'
import backupRoutes from './routes/backupRoutes.js'
import reviewRoutes from './routes/reviewRoutes.js'
import feedRoutes from './routes/feedRoutes.js'
import promoRoutes from './routes/promoRoutes.js'
import visitRoutes from './routes/visitRoutes.js'
import comboRoutes from './routes/comboRoutes.js'
import nexpressRoutes from './routes/nexpressRoutes.js'
import messengerRoutes from './routes/messengerRoutes.js'
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js'
import { notifyStaleAbandoned } from './controllers/abandonedController.js'

dotenv.config()

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()

app.set('trust proxy', 1)

// JSON/текст хариуг gzip-ээр шахна (зураг зэрэг аль хэдийн шахагдсан төрлийг алгасна).
app.use(compression())

// --- Security middleware ---
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))

// CORS_ORIGIN-д зааснаас гадна тухайн домэйн бүрийн "www." хувилбарыг ч
// автоматаар зөвшөөрнө — учир нь Vercel зэрэг hosting нь бэр домэйныг www
// хувилбар руу чиглүүлдэг тул хоёуланг нь гараар тус тусад нь бичиж мартах
// эрсдэлээс сэргийлнэ (мөн орон зайг trim хийж, санамсаргүй хоосон зай орсноос
// болж бүхэл origin таарахгүй болохоос сэргийлнэ).
const configuredOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

const allowedOrigins = new Set()
for (const origin of configuredOrigins) {
  allowedOrigins.add(origin)
  try {
    const url = new URL(origin)
    const altHost = url.hostname.startsWith('www.') ? url.hostname.slice(4) : `www.${url.hostname}`
    allowedOrigins.add(`${url.protocol}//${altHost}`)
  } catch {
    // Буруу хэлбэртэй origin байвал алгасна — доор cors() өөрөө хориглоно.
  }
}

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true)
      } else {
        callback(new Error('CORS-оор хориглогдсон домэйн.'))
      }
    },
    credentials: true,
  })
)

// JSON body parser-ийг энд бүх route-д нэг стандарт хязгаараар зуучлуулахгүй —
// route бүр өөрийн router файлдаа тохирсон хязгаараар (жишээ нь base64 зураг
// авдаг products/settings route-д томоор) express.json()-ийг тусад нь тохируулна.
// Учир нь эндээс нэг удаа нийтлэг бага хязгаараар зарлачихвал (жишээ нь 2mb)
// доор тухайн route-д зарлах илүү өндөр хязгаар хэзээ ч хүчин төгөлдөр болохгүй
// (эхний parser аль хэдийн biye-ийг хэрэглээд/цуцлаад дуусчихсан байна).

// Бүх /api эндпойнтод хязгаарлалт тогтооно (DoS, brute-force-оос хамгаална)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 минут
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
})
app.use('/api', apiLimiter)

// Нэвтрэх/бүртгүүлэх эндпойнтод илүү хатуу хязгаарлалт (brute-force хамгаалалт)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Хэт олон оролдлого хийсэн байна. Дараа дахин оролдоно уу.' },
})
app.use('/api/auth', authLimiter)

// Static файл — зураг хадгалах сан (local storage сонголтод)
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')))

// --- Routes ---
app.get('/api/health', (req, res) => res.json({ status: 'ok' }))
app.use('/api/auth', authRoutes)
app.use('/api/products', productRoutes)
app.use('/api/orders', orderRoutes)
app.use('/api/upload', uploadRoutes)
app.use('/api/settings', settingsRoutes)
app.use('/api/backup', backupRoutes)
app.use('/api/reviews', reviewRoutes)
app.use('/api/feed', feedRoutes)
app.use('/api/promo', promoRoutes)
app.use('/api/visits', visitRoutes)
app.use('/api/combos', comboRoutes)
app.use('/api/nexpress', nexpressRoutes)
app.use('/api/messenger', messengerRoutes)

app.use(notFoundHandler)
app.use(errorHandler)

const PORT = process.env.PORT || 4000
app.listen(PORT, () => {
  console.log(`✅ Minimal Shop backend ажиллаж байна: http://localhost:${PORT}`)
})

// Дутуу орхисон захиалгыг 2 минут тутамд (мөн сервер сэрэхэд) шалгаж admin-д имэйлээр
// мэдэгдэнэ. Render-ийн үнэгүй сервер 15 минут хүсэлтгүй бол унтдаг тул 10 минутын
// босгыг унтахаас өмнө шалгаж амжина.
const checkAbandoned = () =>
  notifyStaleAbandoned().catch((err) => console.error('Дутуу захиалгын мэдэгдэл:', err.message))
setTimeout(checkAbandoned, 30 * 1000)
setInterval(checkAbandoned, 2 * 60 * 1000)
