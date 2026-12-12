import pool from '../config/db.js'
import { normalizePromoCode, isValidPromoCodeFormat, evaluatePromo } from '../utils/promo.js'

// Checkout дээр код оруулахад урьдчилан шалгаж, хямдралын дүнг харуулна.
// Жинхэнэ хямдралыг захиалга үүсгэх үед серверт дахин тооцоолно (энд буцаасан
// дүнд итгэхгүй).
export async function validatePromo(req, res) {
  const code = normalizePromoCode(req.body.code)
  const subtotal = Number(req.body.subtotal) || 0

  if (!code) {
    return res.status(400).json({ message: 'Промо кодоо оруулна уу.' })
  }

  const result = await pool.query('SELECT * FROM promo_codes WHERE code = $1', [code])
  const promo = result.rows[0]
  const { discount, error } = evaluatePromo(promo, subtotal)

  if (error) {
    return res.status(400).json({ message: error })
  }

  res.json({
    promo: { code: promo.code, discount_type: promo.discount_type, discount_value: promo.discount_value },
    discount,
  })
}

export async function listPromos(req, res) {
  const result = await pool.query('SELECT * FROM promo_codes ORDER BY created_at DESC')
  res.json({ promos: result.rows })
}

function parsePromoBody(body) {
  const code = normalizePromoCode(body.code)
  if (!isValidPromoCodeFormat(code)) {
    return { error: 'Код 3–30 тэмдэгт, зөвхөн латин үсэг, тоо, "-" эсвэл "_" байна.' }
  }

  const discountType = body.discount_type === 'fixed' ? 'fixed' : 'percent'
  const discountValue = Number(body.discount_value)
  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    return { error: 'Хямдралын хэмжээ 0-ээс их тоо байх ёстой.' }
  }
  if (discountType === 'percent' && discountValue > 100) {
    return { error: 'Хувь 100-аас их байж болохгүй.' }
  }

  const minOrder = body.min_order === '' || body.min_order == null ? 0 : Number(body.min_order)
  if (!Number.isFinite(minOrder) || minOrder < 0) {
    return { error: 'Доод дүн зөв тоо байх ёстой.' }
  }

  let maxUses = null
  if (body.max_uses !== '' && body.max_uses != null) {
    maxUses = Number(body.max_uses)
    if (!Number.isInteger(maxUses) || maxUses <= 0) {
      return { error: 'Ашиглах тоо эерэг бүхэл тоо байх ёстой.' }
    }
  }

  let expiresAt = null
  if (body.expires_at) {
    expiresAt = new Date(body.expires_at)
    if (Number.isNaN(expiresAt.getTime())) {
      return { error: 'Дуусах огноо буруу байна.' }
    }
  }

  return {
    values: {
      code,
      discountType,
      discountValue,
      minOrder,
      maxUses,
      expiresAt,
      isActive: body.is_active === undefined ? true : Boolean(body.is_active),
    },
  }
}

export async function createPromo(req, res) {
  const { values, error } = parsePromoBody(req.body)
  if (error) return res.status(400).json({ message: error })

  try {
    const result = await pool.query(
      `INSERT INTO promo_codes (code, discount_type, discount_value, min_order, max_uses, expires_at, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [values.code, values.discountType, values.discountValue, values.minOrder, values.maxUses, values.expiresAt, values.isActive]
    )
    res.status(201).json({ promo: result.rows[0] })
  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({ message: 'Ийм код аль хэдийн байна.' })
    }
    throw err
  }
}

// Зөвхөн идэвхтэй/идэвхгүй төлөвийг солино (бусад талбарыг өөрчлөх бол
// устгаад шинээр үүсгэнэ — аль хэдийн ашиглагдсан кодын нөхцөл гэнэт
// өөрчлөгдөхөөс сэргийлнэ).
export async function updatePromo(req, res) {
  const { id } = req.params
  if (req.body.is_active === undefined) {
    return res.status(400).json({ message: 'is_active утга шаардлагатай.' })
  }
  const result = await pool.query('UPDATE promo_codes SET is_active = $1 WHERE id = $2 RETURNING *', [
    Boolean(req.body.is_active),
    id,
  ])
  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'Промо код олдсонгүй.' })
  }
  res.json({ promo: result.rows[0] })
}

export async function deletePromo(req, res) {
  const { id } = req.params
  const result = await pool.query('DELETE FROM promo_codes WHERE id = $1 RETURNING id', [id])
  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'Промо код олдсонгүй.' })
  }
  res.json({ message: 'Промо код устгагдлаа.', id: result.rows[0].id })
}
