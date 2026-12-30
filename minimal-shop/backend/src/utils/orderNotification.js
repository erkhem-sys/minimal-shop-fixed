import resend, { isMailConfigured } from '../config/resend.js'
import { getBankDetails } from '../controllers/settingsController.js'
import { getShopInfo, mailFrom } from './shopInfo.js'

const SITE_URL = (process.env.FRONTEND_URL || 'https://www.minimalheregleeshop.com').replace(/\/$/, '')

// Хэрэглэгч рүү явсан имэйлд "Хариу бичих" дарахад дэлгүүрийн имэйл рүү очно.
const customerReplyTo = process.env.NOTIFY_EMAIL || undefined

// Банкны шилжүүлгийн "гүйлгээний утга" — frontend-ийн BankTransferInfo-той ижил хэлбэр.
export function transferReference(order) {
  return `${order.id} ${order.customer_phone || ''}`.trim()
}

function formatMNT(amount) {
  return `${Number(amount).toLocaleString('mn-MN')}₮`
}

// Combo болон промо кодын хямдралын мөрүүд ("Хямдрал (CODE): -X₮"), байхгүй бол хоосон.
function discountLine(order) {
  let lines = ''
  if (Number(order.combo_discount) > 0) lines += `Combo хямдрал: -${formatMNT(order.combo_discount)}\n`
  if (Number(order.qty_discount) > 0) lines += `Тоо ширхгийн хямдрал: -${formatMNT(order.qty_discount)}\n`
  if (Number(order.delivery_fee) > 0) lines += `Хүргэлтийн төлбөр: ${formatMNT(order.delivery_fee)}\n`
  if (order.promo_code && Number(order.discount) > 0) {
    lines += `Хямдрал (${order.promo_code}): -${formatMNT(order.discount)}\n`
  }
  return lines
}

const DELIVERY_LABELS = { standard: 'Энгийн хүргэлт', express: 'Шуурхай хүргэлт', pickup: 'Өөрөө очиж авах' }
const PAYMENT_LABELS = {
  bank_transfer: 'Банкны шилжүүлэг',
  qr: 'QR төлбөр',
  cash_on_delivery: 'Хүргэлтээр төлөх',
}

// Шинэ захиалга орж ирэхэд admin-д имэйлээр мэдэгдэнэ. Имэйл тохируулаагүй
// эсвэл илгээхэд алдаа гарсан ч захиалгын үйл явцад саад болохгүйн тулд
// уг функцийг дуудагч тал "await"-гүйгээр дуудна (fire-and-forget).
export async function sendNewOrderEmail(order, items) {
  if (!isMailConfigured) return
  const shop = await getShopInfo()

  const itemsText = items
    .map((item) => `  • ${item.product_name} × ${item.quantity} — ${formatMNT(item.price * item.quantity)}`)
    .join('\n')

  const body = `Шинэ захиалга ирлээ (#${order.id})

Харилцагч: ${order.customer_name}
Утас: ${order.customer_phone}
Хаяг: ${order.customer_address}, ${order.customer_district}
Хүргэлт: ${DELIVERY_LABELS[order.delivery_method] || order.delivery_method}
Төлбөр: ${PAYMENT_LABELS[order.payment_method] || order.payment_method}

Бараа:
${itemsText}
${discountLine(order)}
Нийт дүн: ${formatMNT(order.total)}
${order.gift_message || order.gift_sender_phone ? `\n🎁 БЭЛЭГ${order.gift_sender_phone ? ` — илгээгчийн утас: ${order.gift_sender_phone} (төлбөрөө илгээгчтэй тохирно уу)` : ''}${order.gift_message ? `\nМэндчилгээ: "${order.gift_message}"` : ''}\n` : ''}
Захиалгыг admin панелаас удирдана уу: https://minimal-shop-fixed.vercel.app/admin/orders`

  try {
    const { error } = await resend.emails.send({
      from: mailFrom(shop),
      to: process.env.NOTIFY_EMAIL,
      subject: `Шинэ захиалга #${order.id} — ${formatMNT(order.total)}`,
      text: body,
    })
    if (error) throw error
  } catch (err) {
    console.error('Захиалгын имэйл мэдэгдэл илгээхэд алдаа гарлаа:', err)
  }
}

// Дутуу орхисон захиалга — аль болох хурдан залгавал захиалга болох магадлал өндөр.
export async function sendAbandonedEmail(rows) {
  if (!isMailConfigured || rows.length === 0) return
  const shop = await getShopInfo()
  const list = rows
    .map((r) => {
      const items = (r.items || []).map((i) => `${i.name || '#' + i.id} × ${i.quantity}`).join(', ')
      return `📞 ${r.phone}${r.name ? ` (${r.name})` : ''} — ${formatMNT(r.total)}\n   ${items}`
    })
    .join('\n\n')
  const body = `Захиалгын хуудсанд утсаа бичсэн ч захиалгаа дуусгаагүй хүн байна. Одоо залгавал/SMS бичвэл захиалга болох магадлал өндөр.

${list}

Жагсаалт: ${SITE_URL}/admin/abandoned`
  try {
    const { error } = await resend.emails.send({
      from: mailFrom(shop),
      to: process.env.NOTIFY_EMAIL,
      subject: rows.length === 1
        ? `Дутуу захиалга: ${rows[0].phone} — ${formatMNT(rows[0].total)}`
        : `Дутуу захиалга: ${rows.length} хүн`,
      text: body,
    })
    if (error) throw error
  } catch (err) {
    console.error('Дутуу захиалгын имэйл илгээхэд алдаа гарлаа:', err)
  }
}

// Байгууллагын (олноор) захиалгын хүсэлт — үнэ тохирох гэж admin хурдан залгах ёстой.
export async function sendBulkInquiryEmail(inquiry) {
  if (!isMailConfigured) return
  const shop = await getShopInfo()
  const body = `Байгууллагын захиалгын хүсэлт ирлээ

Байгууллага: ${inquiry.company || '—'}
Нэр: ${inquiry.name || '—'}
Утас: ${inquiry.phone}
Бараа: ${inquiry.product_name || 'Тодорхойгүй / хэд хэдэн бараа'}
Тоо ширхэг: ${inquiry.quantity}
Тэмдэглэл: ${inquiry.note || '—'}

Жагсаалт: ${SITE_URL}/admin/bulk`
  try {
    const { error } = await resend.emails.send({
      from: mailFrom(shop),
      to: process.env.NOTIFY_EMAIL,
      subject: `Байгууллагын захиалга: ${inquiry.quantity} ширхэг — ${inquiry.company || inquiry.phone}`,
      text: body,
    })
    if (error) throw error
  } catch (err) {
    console.error('Байгууллагын захиалгын мэдэгдэл илгээхэд алдаа гарлаа:', err)
  }
}

// Захиалагч өөрөө захиалгаа хийсний баталгаа болгон энэ имэйлийг авна (admin-д
// зориулсан мэдэгдлээс өөр, харилцагчид зориулсан найрсаг өнгө аястай).
// Захиалгын маягтад имэйл заавал биш талбар тул зөвхөн өгсөн үед л дуудагдана.
export async function sendOrderConfirmationEmail(order, items) {
  if (!isMailConfigured) return
  const shop = await getShopInfo()

  const itemsText = items
    .map((item) => `  • ${item.product_name} × ${item.quantity} — ${formatMNT(item.price * item.quantity)}`)
    .join('\n')

  let bankBlock = ''
  if (order.payment_method === 'bank_transfer') {
    try {
      const bank = await getBankDetails()
      if (bank.bankAccount) bankBlock = `
Төлбөр шилжүүлэх данс:
  ${bank.bankName}: ${bank.bankAccount}
  Хүлээн авагч: ${bank.bankAccountHolder} (${shop.shopName})
  Дүн: ${formatMNT(order.total)}
  Гүйлгээний утга: ${transferReference(order)}

Гүйлгээний утга дээр заавал дээрх утгыг бичнэ үү — ингэснээр таны төлбөрийг шуурхай баталгаажуулна.
`
    } catch (err) {
      console.error('Дансны мэдээлэл уншихад алдаа гарлаа:', err)
    }
  }

  const body = `Сайн байна уу, ${order.customer_name}!

Таны захиалгыг бид хүлээн авлаа. Баярлалаа!

Захиалгын дугаар: #${order.id}

Бараа:
${itemsText}
${discountLine(order)}
Нийт дүн: ${formatMNT(order.total)}

Хүргэлт: ${DELIVERY_LABELS[order.delivery_method] || order.delivery_method}
Төлбөр: ${PAYMENT_LABELS[order.payment_method] || order.payment_method}
Хаяг: ${order.customer_address}, ${order.customer_district}
${bankBlock}
Бид удахгүй тантай холбогдож захиалгаа баталгаажуулна. Асуух зүйл байвал ${shop.shopPhone} дугаар руу залгаарай.

Хүндэтгэсэн,
${shop.shopName}`

  try {
    const { error } = await resend.emails.send({
      from: mailFrom(shop),
      to: order.customer_email,
      replyTo: customerReplyTo,
      subject: `Таны захиалга #${order.id} хүлээн авагдлаа`,
      text: body,
    })
    if (error) throw error
  } catch (err) {
    console.error('Захиалгын баталгаажуулах имэйл илгээхэд алдаа гарлаа:', err)
  }
}

// Захиалга ирж, тухайн барааны үлдэгдэл бага (эсвэл дуусах) түвшинд орсон
// үед admin-д мэдэгдэнэ. products нь [{ name, stock }] хэлбэртэй байна.
export async function sendLowStockEmail(products) {
  if (!isMailConfigured || products.length === 0) return
  const shop = await getShopInfo()

  const itemsText = products
    .map((p) => `  • ${p.name} — ${p.stock === 0 ? 'дууссан' : `${p.stock} ширхэг үлдсэн`}`)
    .join('\n')

  const body = `Дараах барааны үлдэгдэл цөөрлөө:

${itemsText}

Бараагаа нэмж захиалах эсвэл admin панелаас үлдэгдлийг шинэчилнэ үү: https://minimal-shop-fixed.vercel.app/admin/products`

  try {
    const { error } = await resend.emails.send({
      from: mailFrom(shop),
      to: process.env.NOTIFY_EMAIL,
      subject: `Барааны үлдэгдэл бага байна (${products.length} бараа)`,
      text: body,
    })
    if (error) throw error
  } catch (err) {
    console.error('Барааны үлдэгдлийн мэдэгдэл илгээхэд алдаа гарлаа:', err)
  }
}

// Админ захиалгын төлөвийг өөрчлөхөд худалдан авагчид мэдэгдэнэ (имэйл өгсөн бол).
// "pending" руу буцаах үед мэдэгдэхгүй.
const STATUS_MESSAGES = {
  processing: {
    subject: (id) => `Таны захиалга #${id} бэлтгэгдэж байна`,
    text: 'Таны захиалгыг бэлтгэж эхэллээ. Удахгүй хүргэлтэд гарна.',
  },
  shipped: {
    subject: (id) => `Таны захиалга #${id} хүргэлтэд гарлаа`,
    text: 'Таны захиалга хүргэлтэд гарлаа. Хүргэгч тантай удахгүй холбогдоно.',
  },
  delivered: {
    subject: (id) => `Таны захиалга #${id} хүргэгдлээ`,
    text: 'Таны захиалга хүргэгдлээ. Манайхаас худалдан авалт хийсэнд баярлалаа! Бараа таалагдсан бол сайт дээр сэтгэгдэл үлдээгээрэй.',
  },
  cancelled: {
    subject: (id) => `Таны захиалга #${id} цуцлагдлаа`,
    text: 'Таны захиалга цуцлагдлаа. Хэрэв энэ алдаа гэж бодож байвал бидэнтэй холбогдоно уу.',
  },
}

export async function sendOrderStatusEmail(order) {
  const shop = await getShopInfo()
  const message = STATUS_MESSAGES[order.status]
  if (!resend || !message || !order.customer_email) return

  const siteUrl = (process.env.FRONTEND_URL || 'https://www.minimalheregleeshop.com').replace(/\/$/, '')
  const body = `Сайн байна уу, ${order.customer_name}!

${message.text}

Захиалгын дугаар: #${order.id}
Нийт дүн: ${formatMNT(order.total)}

Захиалгаа хянах: ${siteUrl}/track-order

Асуух зүйл байвал ${shop.shopPhone} дугаар руу залгаарай.

Хүндэтгэсэн,
${shop.shopName}`

  try {
    const { error } = await resend.emails.send({
      from: mailFrom(shop),
      to: order.customer_email,
      replyTo: customerReplyTo,
      subject: message.subject(order.id),
      text: body,
    })
    if (error) throw error
  } catch (err) {
    console.error('Захиалгын төлвийн имэйл илгээхэд алдаа гарлаа:', err)
  }
}

// "Бараа ирэхэд мэдэгдэх"-д имэйлээ үлдээсэн хэрэглэгчид бараа ирснийг мэдэгдэнэ.
// Амжилттай илгээсэн бол true буцаана.
export async function sendBackInStockEmail(alert, product) {
  if (!resend || !alert.email) return false
  const shop = await getShopInfo()
  const siteUrl = (process.env.FRONTEND_URL || 'https://www.minimalheregleeshop.com').replace(/\/$/, '')
  const body = `Сайн байна уу${alert.name ? `, ${alert.name}` : ''}!

Таны хүлээж байсан "${product.name}" бараа ирлээ. Үнэ: ${formatMNT(product.price)}

Тоо хэмжээ хязгаартай тул эртхэн захиалаарай:
${siteUrl}/products/${product.id}?utm_source=email&utm_campaign=back_in_stock

Асуух зүйл байвал ${shop.shopPhone} дугаар руу залгаарай.

Хүндэтгэсэн,
${shop.shopName}`

  try {
    const { error } = await resend.emails.send({
      from: mailFrom(shop),
      to: alert.email,
      replyTo: customerReplyTo,
      subject: `"${product.name}" бараа ирлээ!`,
      text: body,
    })
    if (error) throw error
    return true
  } catch (err) {
    console.error('Бараа ирсэн имэйл илгээхэд алдаа гарлаа:', err)
    return false
  }
}

// Бараа ирэхэд админд хэн хүлээж байсныг (утасны жагсаалт) мэдэгдэнэ.
export async function sendRestockAdminEmail(product, alerts) {
  if (!isMailConfigured || alerts.length === 0) return
  const shop = await getShopInfo()
  const lines = alerts
    .map((a) => `  • ${a.phone}${a.name ? ` — ${a.name}` : ''}${a.email ? ` (${a.email}, имэйлээр мэдэгдсэн)` : ''}`)
    .join('\n')
  const body = `"${product.name}" бараа ирлээ (үлдэгдэл: ${product.stock}).

Энэ барааг ${alerts.length} хүн хүлээж байсан:
${lines}

Имэйлгүй хүмүүст утсаар залгаж эсвэл мессеж бичиж мэдэгдээрэй. Мэдэгдсэний дараа
Admin → Хянах самбар → "Бараа хүлээж буй хүмүүс" хэсэгт "Мэдэгдсэн" гэж тэмдэглэнэ.`

  try {
    const { error } = await resend.emails.send({
      from: mailFrom(shop),
      to: process.env.NOTIFY_EMAIL,
      subject: `"${product.name}" ирлээ — ${alerts.length} хүн хүлээж байна`,
      text: body,
    })
    if (error) throw error
  } catch (err) {
    console.error('Бараа ирсэн тухай админы имэйл илгээхэд алдаа гарлаа:', err)
  }
}
