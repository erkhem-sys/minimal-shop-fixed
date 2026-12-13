import pool from '../config/db.js'
import { isValidEmail, sanitizeString } from '../utils/validation.js'
import { sendBackInStockEmail, sendRestockAdminEmail } from '../utils/orderNotification.js'

// "Бараа ирэхэд мэдэгдэх": дууссан бараан дээр хэрэглэгч утас (заавал) болон
// имэйлээ (заавал биш) үлдээнэ. Бараа ирэхэд имэйлтэй хүмүүст автоматаар
// имэйл явж, админд хэн хүлээж байгааг мэдэгдэнэ.

const PHONE_PATTERN = /^\+?[0-9]{6,15}$/

export async function createStockAlert(req, res) {
  const productId = Number(req.params.id)
  const phone = sanitizeString(req.body?.phone, 30).replace(/[\s-]/g, '')
  const email = sanitizeString(req.body?.email, 160).toLowerCase()
  const name = sanitizeString(req.body?.name, 120)

  if (!Number.isInteger(productId)) return res.status(404).json({ message: 'Бараа олдсонгүй.' })
  if (!PHONE_PATTERN.test(phone)) return res.status(400).json({ message: 'Утасны дугаараа зөв оруулна уу.' })
  if (email && !isValidEmail(email)) return res.status(400).json({ message: 'Имэйл хаяг буруу байна.' })

  const product = await pool.query('SELECT id, stock FROM products WHERE id = $1', [productId])
  if (product.rows.length === 0) return res.status(404).json({ message: 'Бараа олдсонгүй.' })
  if (product.rows[0].stock > 0) {
    return res.status(400).json({ message: 'Энэ бараа одоо байгаа тул шууд захиалах боломжтой.' })
  }

  // Нэг хүн нэг бараанд давхар бүртгүүлбэл шинэ мэдээллээр шинэчилнэ.
  const existing = await pool.query(
    'SELECT id FROM stock_alerts WHERE product_id = $1 AND phone = $2 AND notified_at IS NULL',
    [productId, phone]
  )
  if (existing.rows.length > 0) {
    await pool.query(
      `UPDATE stock_alerts SET name = COALESCE(NULLIF($1, ''), name), email = COALESCE(NULLIF($2, ''), email) WHERE id = $3`,
      [name, email, existing.rows[0].id]
    )
  } else {
    await pool.query('INSERT INTO stock_alerts (product_id, phone, email, name) VALUES ($1, $2, $3, $4)', [
      productId,
      phone,
      email,
      name,
    ])
  }
  res.status(201).json({ ok: true })
}

// Admin: мэдэгдэл хүлээж буй (notified_at хоосон) хүмүүсийн жагсаалт.
export async function getStockAlerts(req, res) {
  const result = await pool.query(
    `SELECT a.id, a.product_id, a.name, a.phone, a.email, a.created_at, a.emailed_at,
            p.name AS product_name, p.stock
     FROM stock_alerts a JOIN products p ON p.id = a.product_id
     WHERE a.notified_at IS NULL
     ORDER BY (p.stock > 0) DESC, a.created_at ASC`
  )
  res.json({ alerts: result.rows })
}

// Admin: "Мэдэгдсэн" гэж тэмдэглэх (утсаар залгасан/мессеж бичсэний дараа).
export async function markStockAlertNotified(req, res) {
  const result = await pool.query(
    'UPDATE stock_alerts SET notified_at = NOW() WHERE id = $1 AND notified_at IS NULL RETURNING id',
    [req.params.alertId]
  )
  if (result.rows.length === 0) return res.status(404).json({ message: 'Олдсонгүй.' })
  res.json({ ok: true })
}

// Бараа дууссан байснаас үлдэгдэлтэй болоход (updateProduct) дуудна.
// Хариуг хүлээлгэхгүйн тулд "await"-гүйгээр дуудна; алдаа нь зөвхөн log-д.
export async function handleRestock(product) {
  try {
    const result = await pool.query(
      'SELECT id, name, phone, email FROM stock_alerts WHERE product_id = $1 AND notified_at IS NULL ORDER BY created_at',
      [product.id]
    )
    const alerts = result.rows
    if (alerts.length === 0) return

    for (const alert of alerts) {
      if (!alert.email) continue
      const sent = await sendBackInStockEmail(alert, product)
      if (sent) await pool.query('UPDATE stock_alerts SET emailed_at = NOW() WHERE id = $1', [alert.id])
    }
    await sendRestockAdminEmail(product, alerts)
  } catch (err) {
    console.error('Бараа ирсэн мэдэгдэл илгээхэд алдаа гарлаа:', err)
  }
}
