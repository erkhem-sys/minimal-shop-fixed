import pool from '../config/db.js'
import { sanitizeString } from '../utils/validation.js'

// Нүүр хуудасны hero хэсэг болон checkout-ийн төлбөрийн мэдээллийн анхны
// (админ хараахан засаагүй үеийн) утгууд.
const DEFAULTS = {
  logoImage: '',
  heroImage: '',
  heroImages: [],
  heroEyebrow: 'ЦАХИМ ДЭЛГҮҮР · УЛААНБААТАР',
  heroTitle: 'Зөв хэрэгсэл. Хялбар амьдрал.',
  heroSubtitle: 'Өдөр тутмын хэрэгцээт ухаалаг бүтээгдэхүүнүүд. Илүүц зүйлгүй — зөвхөн ашиглах л бараа.',
  bankName: 'Хас Банк',
  bankAccount: 'MN960032005005824809',
  bankAccountHolder: 'Эрхэмээ Оюунчимэг',
  qrImage: '',
  qrNote: '80701907 - Эрхэмээ',
  pickupAddress: '',
  pickupMapUrl: 'https://maps.app.goo.gl/EqbSU7HAitxPioyQA',
}

const SETTINGS_KEYS = Object.keys(DEFAULTS)
const MAX_HERO_IMAGES = 6
const MAX_IMAGE_VALUE_LENGTH = 3_000_000

// heroImage/qrImage нь base64 data URI байж болох тул бусад текст талбаруудаас
// тэс өөр, хамаагүй том хязгаартай байх ёстой (тайрвал зургийг эвдэнэ).
function maxLengthFor(key) {
  if (key === 'logoImage' || key === 'heroImage' || key === 'qrImage') return MAX_IMAGE_VALUE_LENGTH
  if (key === 'heroSubtitle') return 500
  return 200
}

// Нүүр хуудсанд эргэлдэж харагдах зургийн жагсаалт. Массив биш бол null буцааж
// алдаа мэдэгдэнэ; хоосон утгуудыг хасаж, дээд тал нь MAX_HERO_IMAGES ширхэгээр хязгаарлана.
function sanitizeHeroImages(value) {
  if (!Array.isArray(value)) return null
  return value
    .filter((v) => typeof v === 'string')
    .map((v) => v.trim().slice(0, MAX_IMAGE_VALUE_LENGTH))
    .filter(Boolean)
    .slice(0, MAX_HERO_IMAGES)
}

async function loadSettings() {
  const result = await pool.query('SELECT key, value FROM settings')

  const settings = { ...DEFAULTS }
  for (const row of result.rows) {
    if (row.key === 'heroImages') {
      try {
        const parsed = JSON.parse(row.value)
        if (Array.isArray(parsed)) settings.heroImages = parsed
      } catch {
        // хуучин/буруу утга бол анхны хоосон жагсаалт хэвээр үлдэнэ
      }
    } else if (SETTINGS_KEYS.includes(row.key) && row.value) {
      settings[row.key] = row.value
    }
  }

  return settings
}

export async function getSettings(req, res) {
  const settings = await loadSettings()
  res.json({ settings })
}

// Header/Footer/AdminLayout бараг БҮХ хуудсан дээр лого харуулахын тулд энэ
// route-ыг дуудна. Иймд зөвхөн logoImage-ийг нь ганцаарчлан буцаана — бусад
// тохиргоо (hero carousel-ийн хэд хэдэн зураг г.м.) том байж болдог тул бүх
// хуудас ачаалах бүрт тэдгээрийг дамжуулбал сайтыг дэмий удаашруулна.
export async function getLogoSetting(req, res) {
  const result = await pool.query("SELECT value FROM settings WHERE key = 'logoImage'")
  res.json({ logoImage: result.rows[0]?.value || '' })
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

  const settings = await loadSettings()
  res.json({ settings })
}
