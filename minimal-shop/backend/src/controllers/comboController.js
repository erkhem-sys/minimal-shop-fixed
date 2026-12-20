import pool from '../config/db.js'
import { THUMB_COLUMNS, thumbUrl } from './productController.js'

// Combo-д орсон бараануудын жагсаалтад харуулах мэдээллийг (зураг нь URL
// хэлбэрээр) нэг дор татаж combo бүрд залгана.
async function attachProducts(combos) {
  const ids = [...new Set(combos.flatMap((c) => [c.product_a_id, c.product_b_id]))]
  if (ids.length === 0) return []
  const result = await pool.query(
    `SELECT p.id, p.name, p.price, p.stock, ${THUMB_COLUMNS} p.category
     FROM products p WHERE p.id = ANY($1::int[])`,
    [ids]
  )
  const byId = new Map(result.rows.map((p) => [p.id, { ...p, ...thumbUrl(p) }]))
  return combos
    .map((c) => ({ ...c, product_a: byId.get(c.product_a_id), product_b: byId.get(c.product_b_id) }))
    .filter((c) => c.product_a && c.product_b)
}

// Нийтэд: идэвхтэй combo-ууд. product_id өгвөл зөвхөн тухайн бараа орсон combo.
export async function getActiveCombos(req, res) {
  const productId = Number(req.query.product_id)
  const params = []
  let where = 'WHERE active = TRUE'
  if (Number.isInteger(productId) && productId > 0) {
    params.push(productId)
    where += ' AND (product_a_id = $1 OR product_b_id = $1)'
  }
  const result = await pool.query(
    `SELECT id, product_a_id, product_b_id, discount FROM combos ${where} ORDER BY discount DESC, id`,
    params
  )
  res.json({ combos: await attachProducts(result.rows) })
}

export async function listCombos(req, res) {
  const result = await pool.query('SELECT * FROM combos ORDER BY created_at DESC')
  res.json({ combos: await attachProducts(result.rows) })
}

// Хямдрал нь хоёр барааны нийт үнээс бага байх ёстой (үнэгүй/хасах дүн гарахгүй).
async function validateComboBody(body) {
  const a = Number(body.product_a_id)
  const b = Number(body.product_b_id)
  const discount = Math.round(Number(body.discount))
  if (!Number.isInteger(a) || !Number.isInteger(b) || a <= 0 || b <= 0) {
    return { error: 'Хоёр бараагаа сонгоно уу.' }
  }
  if (a === b) return { error: 'Өөр өөр хоёр бараа сонгоно уу.' }
  if (!Number.isFinite(discount) || discount <= 0) {
    return { error: 'Хямдралын дүнгээ оруулна уу.' }
  }
  const products = await pool.query('SELECT id, price FROM products WHERE id = ANY($1::int[])', [[a, b]])
  if (products.rows.length !== 2) return { error: 'Бараа олдсонгүй.' }
  const sum = products.rows.reduce((s, p) => s + Number(p.price), 0)
  if (discount >= sum) {
    return { error: 'Хямдрал хоёр барааны нийт үнээс бага байх ёстой.' }
  }
  // Ижил хосыг (дарааллаас үл хамааран) нэг л удаа бүртгэнэ.
  return { value: { a: Math.min(a, b), b: Math.max(a, b), discount } }
}

export async function createCombo(req, res) {
  const { value, error } = await validateComboBody(req.body)
  if (error) return res.status(400).json({ message: error })
  const exists = await pool.query('SELECT id FROM combos WHERE product_a_id = $1 AND product_b_id = $2', [
    value.a,
    value.b,
  ])
  if (exists.rows.length > 0) {
    return res.status(409).json({ message: 'Энэ хоёр барааны combo аль хэдийн байна.' })
  }
  const result = await pool.query(
    'INSERT INTO combos (product_a_id, product_b_id, discount) VALUES ($1, $2, $3) RETURNING *',
    [value.a, value.b, value.discount]
  )
  res.status(201).json({ combo: result.rows[0] })
}

// Идэвхтэй эсэх болон хямдралын дүнг л өөрчилнө (хосыг өөрчлөх бол устгаад шинээр).
export async function updateCombo(req, res) {
  const current = await pool.query('SELECT * FROM combos WHERE id = $1', [req.params.id])
  const combo = current.rows[0]
  if (!combo) return res.status(404).json({ message: 'Combo олдсонгүй.' })

  let discount = combo.discount
  if (req.body.discount !== undefined) {
    const { value, error } = await validateComboBody({
      product_a_id: combo.product_a_id,
      product_b_id: combo.product_b_id,
      discount: req.body.discount,
    })
    if (error) return res.status(400).json({ message: error })
    discount = value.discount
  }
  const active = req.body.active === undefined ? combo.active : Boolean(req.body.active)

  const result = await pool.query('UPDATE combos SET discount = $1, active = $2 WHERE id = $3 RETURNING *', [
    discount,
    active,
    combo.id,
  ])
  res.json({ combo: result.rows[0] })
}

export async function deleteCombo(req, res) {
  const result = await pool.query('DELETE FROM combos WHERE id = $1 RETURNING id', [req.params.id])
  if (result.rows.length === 0) return res.status(404).json({ message: 'Combo олдсонгүй.' })
  res.json({ id: result.rows[0].id })
}
