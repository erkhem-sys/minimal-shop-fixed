import { computeDiscounts } from '../utils/pricing.js'
import { computeDeliveryFee, loadDeliveryRules } from '../utils/deliveryFee.js'
import pool from '../config/db.js'
import { isNonEmptyString, isValidEmail, sanitizeString } from '../utils/validation.js'
import {
  sendNewOrderEmail,
  sendOrderConfirmationEmail,
  sendLowStockEmail,
  sendOrderStatusEmail,
} from '../utils/orderNotification.js'
import { normalizePromoCode, evaluatePromo } from '../utils/promo.js'
import { normalizeSource } from './visitController.js'
import { sendPurchaseEvent } from '../utils/metaCapi.js'
import { markCheckoutRecovered } from './abandonedController.js'

// Захиалгын барааны өртөг (unit_cost) нь зөвхөн ашгийн тайланд — хэрэглэгч,
// захиалга хянах хуудасны хариунд хэзээ ч орохгүй.
function publicItem(item) {
  // eslint-disable-next-line no-unused-vars
  const { unit_cost, ...rest } = item
  return rest
}

const VALID_STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled']
// AdminDashboardPage-ийн "Үлдэгдэл багатай бараа" мэдээллийн хязгаартай ижил байлгав.
const LOW_STOCK_THRESHOLD = 5

// Захиалга цуцлагдах/устгагдах үед барааны нөөцийг буцааж нэмнэ.
// stock_restored тэмдгээр давхар нэмэхээс сэргийлнэ (жишээ нь цуцлагдсан
// захиалгыг дараа нь устгах үед stock хоёр удаа нэмэгдэхгүй байх).
async function restoreOrderStock(client, orderId) {
  const itemsResult = await client.query(
    'SELECT product_id, quantity FROM order_items WHERE order_id = $1',
    [orderId]
  )
  for (const item of itemsResult.rows) {
    await client.query('UPDATE products SET stock = stock + $1 WHERE id = $2', [
      item.quantity,
      item.product_id,
    ])
  }
}

// Сайтаас ирсэн захиалга.
export function createOrder(req, res) {
  return placeOrder(req, res, { manual: false })
}

// Админ чат/утсаар авсан захиалгаа гараар бүртгэнэ: үнэ, combo хямдрал, үлдэгдэл
// сайтын захиалгатай яг адил бодогдоно; эх сурвалж нь сонгосон суваг болно.
const MANUAL_SOURCES = ['messenger', 'phone', 'instagram', 'tiktok', 'walkin', 'other']
export function createManualOrder(req, res) {
  const body = req.body || {}
  const customer = { ...(body.customer || {}) }
  if (body.delivery === 'pickup') {
    if (!isNonEmptyString(customer.address)) customer.address = 'Дэлгүүрээс очиж авна'
    if (!isNonEmptyString(customer.district)) customer.district = 'Өөрөө очиж авах'
  }
  req.body = {
    customer,
    delivery: body.delivery,
    payment: 'cash_on_delivery',
    items: body.items,
    source: MANUAL_SOURCES.includes(body.source) ? body.source : 'other',
  }
  return placeOrder(req, res, { manual: true })
}

const MAX_ITEM_QTY = 99

// Газрын зургаас ирсэн координат — Монголын нутаг дэвсгэрт л хүлээн авна, бусад үед null.
function parseCoordinate(value, min, max) {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 1e6) / 1e6 : null
}

async function placeOrder(req, res, { manual }) {
  const { customer, delivery, payment, items, promo_code, source, campaign, fbp, fbc, visitorId, gift_message, gift_sender_phone } = req.body

  if (!customer || !isNonEmptyString(customer.name) || !isNonEmptyString(customer.phone)) {
    return res.status(400).json({ message: 'Хүргэлтийн мэдээллээ бөглөнө үү.' })
  }
  const phoneDigits = String(customer.phone).replace(/\D/g, '')
  if (phoneDigits.length < 8 || phoneDigits.length > 12) {
    return res.status(400).json({ message: 'Утасны дугаараа зөв оруулна уу (8 оронтой).' })
  }
  if (!isNonEmptyString(customer.address) || !isNonEmptyString(customer.district)) {
    return res.status(400).json({ message: 'Хаягаа бөглөнө үү.' })
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'Сагс хоосон байна.' })
  }
  // Тоо ширхэг эерэг бүхэл тоо, нэг бараа нэг л мөр байх ёстой — эс бөгөөс
  // сөрөг тоогоор үнэ бууруулж, үлдэгдэл нэмэх боломжтой болно.
  const seenProducts = new Set()
  for (const item of items) {
    const qty = Number(item?.quantity)
    const pid = Number(item?.product_id)
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_ITEM_QTY || !Number.isInteger(pid) || seenProducts.has(pid)) {
      return res.status(400).json({ message: 'Сагсны бараа буруу байна.' })
    }
    seenProducts.add(pid)
  }
  // Имэйл заавал биш — өгсөн бол зөв хэлбэртэй байх ёстой.
  if (customer.email && !isValidEmail(customer.email)) {
    return res.status(400).json({ message: 'Имэйл хаяг буруу байна.' })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    let total = 0
    const validatedItems = []
    const lowStockProducts = []

    for (const item of items) {
      const productResult = await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [
        item.product_id,
      ])
      const product = productResult.rows[0]

      if (!product) {
        throw Object.assign(new Error(`Бараа олдсонгүй (ID: ${item.product_id}).`), { status: 400 })
      }
      if (product.stock < item.quantity) {
        throw Object.assign(new Error(`"${product.name}" барааны үлдэгдэл хүрэлцэхгүй байна.`), {
          status: 400,
        })
      }

      const lineTotal = Number(product.price) * Number(item.quantity)
      total += lineTotal
      validatedItems.push({
        product_id: product.id,
        product_name: product.name,
        quantity: item.quantity,
        price: product.price,
        unit_cost: product.cost_price,
        tiers: product.quantity_tiers,
        category: product.category,
      })

      await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [
        item.quantity,
        product.id,
      ])

      // Зөвхөн ЭНЭ захиалгаар анх удаа босго давсан үед л мэдэгдэнэ (өмнө нь
      // аль хэдийн бага байсан бол захиалга бүрд давтан илгээхгүй байх зорилготой).
      const newStock = product.stock - item.quantity
      if (product.stock > LOW_STOCK_THRESHOLD && newStock <= LOW_STOCK_THRESHOLD) {
        lowStockProducts.push({ name: product.name, stock: newStock })
      }
    }

    // Combo болон тоо ширхгийн урамшууллын хямдрал. Промо кодоос өмнө хасна
    // (промо нь үлдсэн дүнгээс бодогдоно) — frontend ч ингэж харуулдаг.
    const comboResult = await client.query('SELECT id, product_a_id, product_b_id, discount FROM combos WHERE active = TRUE')
    const { comboDiscount, qtyDiscount } = computeDiscounts(
      validatedItems.map((i) => ({ id: i.product_id, quantity: i.quantity, price: i.price, tiers: i.tiers })),
      comboResult.rows
    )
    total -= comboDiscount + qtyDiscount
    // Хүргэлтийн төлбөрийг промо кодоос өмнөх барааны дүнгээр шийднэ.
    const goodsTotal = total

    // Промо код: хямдралыг зөвхөн барааны дүнгээс (хүргэлтгүй) серверт дахин
    // тооцоолно. FOR UPDATE нь хязгаартай кодыг зэрэг олон захиалга давж
    // ашиглахаас сэргийлнэ.
    let appliedPromoCode = ''
    let discount = 0
    const promoCode = normalizePromoCode(promo_code)
    if (promoCode) {
      const promoResult = await client.query('SELECT * FROM promo_codes WHERE code = $1 FOR UPDATE', [promoCode])
      const evaluation = evaluatePromo(promoResult.rows[0], total)
      if (evaluation.error) {
        throw Object.assign(new Error(evaluation.error), { status: 400 })
      }
      discount = evaluation.discount
      appliedPromoCode = promoCode
      total -= discount
      await client.query('UPDATE promo_codes SET used_count = used_count + 1 WHERE code = $1', [promoCode])
    }

    // Хүргэлтийн компанитай гэрээтэй тул хүргэлт үнэгүй; зөвхөн хүргэлт эсвэл
    // очиж авах сонголт хүлээн авна.
    const deliveryMethod = delivery === 'pickup' ? 'pickup' : 'standard'
    // Гэр ахуйн хямд бараанд л хүргэлтийн төлбөр нэмэгдэнэ (utils/deliveryFee.js).
    const deliveryFee = computeDeliveryFee({
      categories: validatedItems.map((i) => i.category),
      goodsTotal,
      method: deliveryMethod,
      rules: await loadDeliveryRules(client),
    })
    total += deliveryFee
    // Хоёулаа зөв үед л хадгална (нэг нь дутуу цэг утгагүй).
    let lat = deliveryMethod === 'pickup' ? null : parseCoordinate(customer.lat, 41.5, 52.2)
    let lng = deliveryMethod === 'pickup' ? null : parseCoordinate(customer.lng, 87.7, 120)
    if (lat === null || lng === null) lat = lng = null
    // Урьдчилж төлбөр авдаггүй — хүргэлтийн компани хүлээлгэн өгөхдөө хураана.
    const ALLOWED_PAYMENTS = ['cash_on_delivery']

    const orderResult = await client.query(
      `INSERT INTO orders
        (user_id, customer_name, customer_phone, customer_email, customer_address, customer_district, delivery_method, payment_method, total, status, promo_code, discount, source, campaign, combo_discount, qty_discount, visitor_id, customer_lat, customer_lng, gift_message, gift_sender_phone, delivery_fee)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending', $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
       RETURNING *`,
      [
        manual ? null : req.user?.id || null,
        sanitizeString(customer.name, 120),
        sanitizeString(customer.phone, 30),
        sanitizeString(customer.email, 160).toLowerCase(),
        sanitizeString(customer.address, 300),
        sanitizeString(customer.district, 100),
        deliveryMethod,
        ALLOWED_PAYMENTS.includes(payment) ? payment : 'cash_on_delivery',
        total,
        appliedPromoCode,
        discount,
        normalizeSource(source) || 'direct',
        sanitizeString(campaign, 100),
        comboDiscount,
        qtyDiscount,
        sanitizeString(visitorId, 40),
        lat,
        lng,
        sanitizeString(gift_message, 300),
        sanitizeString(gift_sender_phone, 30),
        deliveryFee,
      ]
    )

    const order = orderResult.rows[0]

    for (const item of validatedItems) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, product_name, quantity, price, unit_cost)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [order.id, item.product_id, item.product_name, item.quantity, item.price, item.unit_cost ?? null]
      )
    }

    await client.query('COMMIT')

    // Хариу буцаахад саад болохгүйн тулд "await"-гүйгээр дуудна. Гараар
    // бүртгэсэн захиалгыг админ өөрөө оруулсан тул түүнд мэдэгдэх шаардлагагүй.
    if (!manual) sendNewOrderEmail(order, validatedItems)
    if (order.customer_email) {
      sendOrderConfirmationEmail(order, validatedItems)
    }
    if (lowStockProducts.length > 0) {
      sendLowStockEmail(lowStockProducts)
    }
    markCheckoutRecovered(order.id, sanitizeString(visitorId, 40), customer.phone).catch((err) =>
      console.error('Дутуу захиалгыг хаахад алдаа:', err.message)
    )
    // Meta-д зөвхөн вэбсайтаар хийгдсэн худалдан авалтыг илгээнэ.
    if (!manual) sendPurchaseEvent(order, validatedItems, {
      ip: req.ip,
      userAgent: req.get('user-agent') || '',
      fbp,
      fbc,
      visitorId: sanitizeString(visitorId, 40),
    })

    res.status(201).json({ order })
  } catch (err) {
    await client.query('ROLLBACK')
    const status = err.status || 500
    res.status(status).json({ message: err.message || 'Захиалга үүсгэхэд алдаа гарлаа.' })
  } finally {
    client.release()
  }
}

// Админ самбарт шинэ захиалга ирснийг мэдэхэд зориулсан хөнгөн хүсэлт —
// бүх захиалгыг татахгүйгээр хамгийн сүүлийн захиалга болон хүлээгдэж буй тоог буцаана.
export async function getOrdersSummary(req, res) {
  const result = await pool.query(
    `SELECT
       (SELECT COUNT(*)::int FROM orders WHERE status = 'pending') AS pending_count,
       o.id, o.customer_name, o.total, o.created_at
     FROM (SELECT 1) AS one
     LEFT JOIN LATERAL (SELECT id, customer_name, total, created_at FROM orders ORDER BY id DESC LIMIT 1) o ON true`
  )
  const row = result.rows[0]
  res.json({
    pendingCount: row.pending_count,
    latest: row.id ? { id: row.id, customerName: row.customer_name, total: row.total, createdAt: row.created_at } : null,
  })
}

export async function getOrders(req, res) {
  // Админ бол бүх захиалгыг, энгийн хэрэглэгч бол өөрийнхөө захиалгыг харна.
  const isAdmin = req.user?.role === 'admin'
  const query = isAdmin
    ? 'SELECT * FROM orders ORDER BY created_at DESC'
    : 'SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC'
  const params = isAdmin ? [] : [req.user.id]

  const ordersResult = await pool.query(query, params)
  const orders = ordersResult.rows

  if (orders.length === 0) {
    return res.json({ orders: [] })
  }

  const orderIds = orders.map((o) => o.id)
  const itemsResult = await pool.query('SELECT * FROM order_items WHERE order_id = ANY($1)', [orderIds])

  const itemsByOrder = {}
  for (const item of itemsResult.rows) {
    if (!itemsByOrder[item.order_id]) itemsByOrder[item.order_id] = []
    itemsByOrder[item.order_id].push(publicItem(item))
  }

  const ordersWithItems = orders.map((o) => ({
    ...o,
    customer: {
      name: o.customer_name,
      phone: o.customer_phone,
      email: o.customer_email,
      address: o.customer_address,
      district: o.customer_district,
    },
    items: itemsByOrder[o.id] || [],
  }))

  res.json({ orders: ordersWithItems })
}

// Зочин (акаунтгүй) хэрэглэгч захиалгынхаа дугаар + захиалга өгөхдөө ашигласан
// утасны дугаараараа захиалгынхаа төлөвийг шалгах боломж. Нэвтрэх шаардлагагүй
// тул аюулгүй байдлын үүднээс зөвхөн дугаар+утас ХОЁУЛАА таарсан үед л дэлгэрэнгүй
// мэдээлэл буцаана (аль нь буруугаас үл хамааран ижил ерөнхий алдааны мессеж).
export async function trackOrder(req, res) {
  const { id, phone } = req.query

  if (!id || !phone || !/^\d+$/.test(String(id))) {
    return res.status(400).json({ message: 'Захиалгын дугаар болон утасны дугаараа оруулна уу.' })
  }

  const orderResult = await pool.query('SELECT * FROM orders WHERE id = $1', [id])
  const order = orderResult.rows[0]

  const normalizedInput = String(phone).replace(/\D/g, '')
  const normalizedStored = order ? String(order.customer_phone).replace(/\D/g, '') : ''

  if (!order || !normalizedInput || normalizedStored !== normalizedInput) {
    return res.status(404).json({ message: 'Захиалга олдсонгүй. Дугаар, утасны дугаараа шалгана уу.' })
  }

  const itemsResult = await pool.query('SELECT * FROM order_items WHERE order_id = $1', [id])

  res.json({
    order: {
      id: order.id,
      customer_name: order.customer_name,
      customer_district: order.customer_district,
      customer_address: order.customer_address,
      delivery_method: order.delivery_method,
      payment_method: order.payment_method,
      status: order.status,
      is_paid: order.is_paid,
      total: order.total,
      promo_code: order.promo_code,
      discount: order.discount,
      combo_discount: order.combo_discount,
      qty_discount: order.qty_discount,
      created_at: order.created_at,
      items: itemsResult.rows.map(publicItem),
    },
  })
}

export async function getOrderById(req, res) {
  const { id } = req.params
  const orderResult = await pool.query('SELECT * FROM orders WHERE id = $1', [id])

  if (orderResult.rows.length === 0) {
    return res.status(404).json({ message: 'Захиалга олдсонгүй.' })
  }

  const order = orderResult.rows[0]
  const isAdmin = req.user?.role === 'admin'
  const isOwner = req.user && order.user_id === req.user.id

  if (!isAdmin && !isOwner) {
    return res.status(403).json({ message: 'Энэ захиалгыг харах эрхгүй байна.' })
  }

  const itemsResult = await pool.query('SELECT * FROM order_items WHERE order_id = $1', [id])

  res.json({
    order: {
      ...order,
      customer: {
        name: order.customer_name,
        phone: order.customer_phone,
        email: order.customer_email,
        address: order.customer_address,
        district: order.customer_district,
      },
      items: itemsResult.rows.map(publicItem),
    },
  })
}

export async function updateOrderStatus(req, res) {
  const { id } = req.params
  const { status, is_paid: isPaid } = req.body

  const existing = await pool.query('SELECT * FROM orders WHERE id = $1', [id])
  if (existing.rows.length === 0) {
    return res.status(404).json({ message: 'Захиалга олдсонгүй.' })
  }
  const current = existing.rows[0]

  const nextStatus = status !== undefined ? status : current.status
  if (!VALID_STATUSES.includes(nextStatus)) {
    return res.status(400).json({ message: 'Захиалгын төлөв буруу байна.' })
  }
  const nextIsPaid = isPaid !== undefined ? Boolean(isPaid) : current.is_paid

  const shouldRestoreStock =
    nextStatus === 'cancelled' && current.status !== 'cancelled' && !current.stock_restored

  if (shouldRestoreStock) {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await restoreOrderStock(client, id)
      const result = await client.query(
        'UPDATE orders SET status = $1, is_paid = $2, stock_restored = TRUE WHERE id = $3 RETURNING *',
        [nextStatus, nextIsPaid, id]
      )
      await client.query('COMMIT')
      sendOrderStatusEmail(result.rows[0])
      return res.json({ order: result.rows[0] })
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }
  }

  const result = await pool.query(
    'UPDATE orders SET status = $1, is_paid = $2 WHERE id = $3 RETURNING *',
    [nextStatus, nextIsPaid, id]
  )

  // Зөвхөн төлөв бодитоор өөрчлөгдсөн үед мэдэгдэнэ (жишээ нь зөвхөн "Төлөгдсөн"
  // гэж тэмдэглэхэд имэйл явуулахгүй). "await"-гүй — хариуг удаашруулахгүй.
  if (nextStatus !== current.status) {
    sendOrderStatusEmail(result.rows[0])
  }

  res.json({ order: result.rows[0] })
}

export async function deleteOrder(req, res) {
  const { id } = req.params

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const existing = await client.query(
      'SELECT stock_restored FROM orders WHERE id = $1 FOR UPDATE',
      [id]
    )
    if (existing.rows.length === 0) {
      await client.query('ROLLBACK')
      return res.status(404).json({ message: 'Захиалга олдсонгүй.' })
    }
    if (!existing.rows[0].stock_restored) {
      await restoreOrderStock(client, id)
    }
    // order_items хүснэгт нь order_id-г ON DELETE CASCADE-тэй холбосон тул
    // захиалгыг устгахад холбогдох мөрүүд нь автоматаар устана.
    await client.query('DELETE FROM orders WHERE id = $1', [id])
    await client.query('COMMIT')
    res.json({ message: 'Захиалга устгагдлаа.', id: Number(id) })
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}
