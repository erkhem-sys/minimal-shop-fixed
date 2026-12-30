import pool from '../config/db.js'
import { sanitizeString } from '../utils/validation.js'
import { toImageUrl } from '../utils/imageData.js'
import { SHOP_DEFAULTS, SHOP_KEYS, clearShopInfoCache } from '../utils/shopInfo.js'
import { DELIVERY_DEFAULTS, DELIVERY_KEYS, sanitizeAmount } from '../utils/deliveryFee.js'

// Нүүр хуудасны hero хэсэг болон checkout-ийн төлбөрийн мэдээллийн анхны
// (админ хараахан засаагүй үеийн) утгууд.
const DEFAULT_ANNOUNCEMENT = 'Хүргэлт үнэгүй | Хүлээж аваад төлнө'

const DEFAULTS = {
  ...SHOP_DEFAULTS,
  // Гэр ахуйн барааны хүргэлтийн төлбөр ба үнэгүй болох босго (utils/deliveryFee.js).
  ...DELIVERY_DEFAULTS,
  logoImage: '',
  heroImage: '',
  heroImages: [],
  heroEyebrow: 'ЦАХИМ ДЭЛГҮҮР · УЛААНБААТАР',
  heroTitle: 'Зөв хэрэгсэл. Хялбар амьдрал.',
  heroSubtitle: 'Өдөр тутмын хэрэгцээт ухаалаг бүтээгдэхүүнүүд. Илүүц зүйлгүй — зөвхөн ашиглах л бараа.',
  // Данс, QR, байршлыг дэлгүүр бүр админаас өөрөө оруулна — кодонд хэний ч
  // данс бичихгүй (шинэ дэлгүүрт өөр хүний данс харагдахаас сэргийлнэ).
  bankName: '',
  bankAccount: '',
  bankAccountHolder: '',
  qrImage: '',
  qrNote: '',
  pickupAddress: '',
  pickupMapUrl: '',
  signatureImage: '',
  // Сайтын буланд харагдах Messenger товчны холбоос (жишээ нь https://m.me/manuulgear).
  messengerUrl: '',
  // Бүх хуудасны дээд талын өнгөт зурвас. Хоосон хадгалвал зурвас нуугдана.
  announcement: DEFAULT_ANNOUNCEMENT,
}

const SETTINGS_KEYS = Object.keys(DEFAULTS)
const MAX_HERO_IMAGES = 6
const MAX_IMAGE_VALUE_LENGTH = 3_000_000

// heroImage/qrImage нь base64 data URI байж болох тул бусад текст талбаруудаас
// тэс өөр, хамаагүй том хязгаартай байх ёстой (тайрвал зургийг эвдэнэ).
function maxLengthFor(key) {
  if (key === 'logoImage' || key === 'heroImage' || key === 'qrImage' || key === 'signatureImage') return MAX_IMAGE_VALUE_LENGTH
  if (key === 'heroSubtitle' || key === 'shopDescription') return 500
  return 200
}

// Нүүр хуудсанд эргэлдэж харагдах зургийн жагсаалт — зураг тус бүр заавал биш
// холбогдсон барааны ID-тай байж болно (дарахад шууд тэр бараа руу орно).
// Хуучин өгөгдөл (зөвхөн зурган string-үүдийн массив) байж болзошгүй тул
// хоёр хэлбэрийг аль алиныг нь зөвшөөрнө. Массив биш бол null буцааж алдаа
// мэдэгдэнэ; хоосон утгуудыг хасаж, дээд тал нь MAX_HERO_IMAGES ширхэгээр хязгаарлана.
function sanitizeHeroImages(value) {
  if (!Array.isArray(value)) return null
  return value
    .map((item) => {
      if (typeof item === 'string') {
        const image = item.trim().slice(0, MAX_IMAGE_VALUE_LENGTH)
        return image ? { image, productId: null } : null
      }
      if (item && typeof item === 'object' && typeof item.image === 'string') {
        const image = item.image.trim().slice(0, MAX_IMAGE_VALUE_LENGTH)
        if (!image) return null
        const productId = Number.isInteger(item.productId) ? item.productId : null
        const label = typeof item.label === 'string' ? item.label.trim().slice(0, 40) : ''
        return { image, productId, label }
      }
      return null
    })
    .filter(Boolean)
    .slice(0, MAX_HERO_IMAGES)
}

// Захиалгын баталгаажуулах имэйлд шилжүүлгийн мэдээлэл оруулахад ашиглана.
export async function getBankDetails() {
  const result = await pool.query(
    "SELECT key, value FROM settings WHERE key IN ('bankName', 'bankAccount', 'bankAccountHolder')"
  )
  const bank = { bankName: DEFAULTS.bankName, bankAccount: DEFAULTS.bankAccount, bankAccountHolder: DEFAULTS.bankAccountHolder }
  for (const row of result.rows) if (row.value) bank[row.key] = row.value
  return bank
}

async function loadSettings() {
  const result = await pool.query('SELECT key, value FROM settings')

  const settings = { ...DEFAULTS }
  for (const row of result.rows) {
    if (row.key === 'heroImages') {
      try {
        const parsed = JSON.parse(row.value)
        if (Array.isArray(parsed)) {
          // Хуучин формат (зөвхөн string-үүдийн массив) байсан бол шинэ
          // {image, productId} хэлбэрт хөрвүүлнэ — одоо байгаа зургуудыг
          // алдахгүй байлгахын тулд.
          settings.heroImages = parsed.map((item) =>
            typeof item === 'string' ? { image: item, productId: null } : item
          )
        }
      } catch {
        // хуучин/буруу утга бол анхны хоосон жагсаалт хэвээр үлдэнэ
      }
    } else if (row.key === 'announcement') {
      settings.announcement = row.value
    } else if (SETTINGS_KEYS.includes(row.key) && row.value) {
      settings[row.key] = row.value
    }
  }

  return settings
}

// Нийтэд нээлттэй тохиргоо: гарын үсэг (signatureImage) хасагдсан, зургууд нь
// cache хийгдэх URL хэлбэртэй. ?fields=a,b өгвөл зөвхөн тэдгээр талбарыг буцаана
// (жишээ нь checkout нүүр хуудасны том hero зургуудыг татах шаардлагагүй).
function toPublicSettings(settings) {
  // eslint-disable-next-line no-unused-vars
  const { signatureImage, ...rest } = settings
  return {
    ...rest,
    logoImage: toImageUrl('/api/settings/image/logoImage', settings.logoImage),
    heroImage: toImageUrl('/api/settings/image/heroImage', settings.heroImage),
    qrImage: toImageUrl('/api/settings/image/qrImage', settings.qrImage),
    heroImages: settings.heroImages.map((item, i) => ({
      ...item,
      image: toImageUrl(`/api/settings/hero/${i}`, item.image),
    })),
  }
}

export async function getSettings(req, res) {
  const settings = toPublicSettings(await loadSettings())
  const fields = typeof req.query.fields === 'string' ? req.query.fields.split(',').map((f) => f.trim()) : null
  if (fields) {
    const picked = {}
    for (const key of fields) {
      if (key in settings) picked[key] = settings[key]
    }
    return res.json({ settings: picked })
  }
  res.json({ settings })
}

// Админы тохиргооны хуудас болон падаан (гарын үсэг хэрэгтэй) — бүрэн, анхны утгууд.
export async function getAdminSettings(req, res) {
  const settings = await loadSettings()
  res.json({ settings })
}

// Header/Footer/AdminLayout бараг БҮХ хуудсан дээр лого харуулахын тулд энэ
// route-ыг дуудна. Иймд зөвхөн logoImage-ийг нь ганцаарчлан буцаана — бусад
// тохиргоо (hero carousel-ийн хэд хэдэн зураг г.м.) том байж болдог тул бүх
// хуудас ачаалах бүрт тэдгээрийг дамжуулбал сайтыг дэмий удаашруулна.
export async function getLogoSetting(req, res) {
  // Messenger холбоосыг ч энд хамт өгнө — бүх хуудас ачаалагдах бүрд нэмэлт хүсэлт гаргахгүйн тулд.
  const result = await pool.query(
    'SELECT key, value FROM settings WHERE key = ANY($1)',
    [['logoImage', 'messengerUrl', 'announcement', ...SHOP_KEYS, ...DELIVERY_KEYS]]
  )
  const values = Object.fromEntries(result.rows.map((r) => [r.key, r.value]))
  res.json({
    // Дэлгүүрийн нэр, утас г.м. — бүх хуудсанд (header, footer, гарчиг) хэрэгтэй.
    ...Object.fromEntries(SHOP_KEYS.map((k) => [k, values[k] || SHOP_DEFAULTS[k]])),
    logoImage: toImageUrl('/api/settings/image/logoImage', values.logoImage || ''),
    messengerUrl: values.messengerUrl || '',
    announcement: 'announcement' in values ? values.announcement : DEFAULT_ANNOUNCEMENT,
    // Сагс, барааны хуудас хүргэлтийн төлбөрийг урьдчилан харуулахад хэрэгтэй.
    ...Object.fromEntries(DELIVERY_KEYS.map((k) => [k, values[k] || DELIVERY_DEFAULTS[k]])),
  })
}

export async function updateSettings(req, res) {
  const updates = []

  for (const key of SETTINGS_KEYS) {
    if (req.body[key] === undefined) continue

    if (key === 'heroImages') {
      const images = sanitizeHeroImages(req.body.heroImages)
      if (images === null) {
        return res.status(400).json({ message: 'Нүүр хуудасны зургийн жагсаалт буруу байна.' })
      }
      updates.push([key, JSON.stringify(images)])
    } else if (DELIVERY_KEYS.includes(key)) {
      const amount = sanitizeAmount(req.body[key])
      if (amount === null) {
        return res.status(400).json({ message: 'Хүргэлтийн төлбөр, босгыг зөвхөн тоогоор оруулна уу.' })
      }
      updates.push([key, amount])
    } else if (key === 'messengerUrl' || key === 'shopFacebookUrl') {
      // Зөвхөн https холбоос зөвшөөрнө (javascript: г.м. хортой утгаас сэргийлнэ).
      const url = sanitizeString(req.body[key], 200)
      updates.push([key, /^https:\/\/\S+$/i.test(url) ? url : ''])
    } else {
      updates.push([key, sanitizeString(req.body[key], maxLengthFor(key))])
    }
  }

  for (const [key, value] of updates) {
    await pool.query(
      `INSERT INTO settings (key, value) VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = $2`,
      [key, value]
    )
  }

  clearShopInfoCache()
  const settings = await loadSettings()
  res.json({ settings })
}
