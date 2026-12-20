// Админы захиалгын жагсаалтыг (шүүсэн байдлаар нь) Excel (.xlsx) файл болгон татна.
// Excel үүсгэх санг зөвхөн экспорт хийх үед ачаалдаг тул (dynamic import) бусад
// хуудасны ачаалах хурдад нөлөөлөхгүй.

import { sourceLabel } from './sourceLabels'

const STATUS_LABELS = {
  pending: 'Хүлээгдэж байна',
  processing: 'Боловсруулж байна',
  shipped: 'Хүргэгдэж байна',
  delivered: 'Хүргэгдсэн',
  cancelled: 'Цуцлагдсан',
}
const DELIVERY_LABELS = { standard: 'Энгийн хүргэлт', express: 'Шуурхай хүргэлт', pickup: 'Өөрөө очиж авах' }
const PAYMENT_LABELS = {
  bank_transfer: 'Банкны шилжүүлэг',
  qr: 'QR төлбөр',
  cash_on_delivery: 'Хүргэлтээр төлөх',
}

const HEADER_STYLE = { fontWeight: 'bold', backgroundColor: '#EEF0F4' }

const COLUMNS = [
  { header: 'Дугаар', width: 9 },
  { header: 'Огноо', width: 17 },
  { header: 'Нэр', width: 20 },
  { header: 'Утас', width: 13 },
  { header: 'Имэйл', width: 24 },
  { header: 'Дүүрэг', width: 16 },
  { header: 'Хаяг', width: 36 },
  { header: 'Бараа', width: 44 },
  { header: 'Промо код', width: 12 },
  { header: 'Хямдрал (₮)', width: 12 },
  { header: 'Дүн (₮)', width: 13 },
  { header: 'Төлбөр', width: 13 },
  { header: 'Төлөв', width: 18 },
  { header: 'Хүргэлт', width: 17 },
  { header: 'Төлбөрийн хэлбэр', width: 19 },
  { header: 'Хаанаас ирсэн', width: 15 },
  { header: 'Кампанит ажил', width: 18 },
]

// Excel огноонд цагийн бүс байдаггүй бөгөөд сан нь Date-ийг UTC-ээр бичдэг.
// Тиймээс хэрэглэгчийн цагийн бүсийн (жишээ нь Улаанбаатар, UTC+8) цагийг
// харуулахын тулд offset-ийг нэмж шилжүүлнэ.
function toLocalWallClock(value) {
  const d = new Date(value)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
}

function orderToRow(order) {
  const items = (order.items || [])
    .map((item) => `${item.product_name || `Бараа #${item.product_id}`} × ${item.quantity}`)
    .join('; ')

  return [
    { type: Number, value: order.id },
    { type: Date, value: toLocalWallClock(order.created_at), format: 'yyyy-mm-dd hh:mm' },
    { type: String, value: order.customer_name || '' },
    // Утсыг текст хэлбэрээр (@) хадгална — Excel тоо болгож хувиргахаас сэргийлнэ.
    { type: String, value: order.customer_phone || '', format: '@' },
    { type: String, value: order.customer_email || '' },
    { type: String, value: order.customer_district || '' },
    { type: String, value: order.customer_address || '' },
    { type: String, value: items },
    // Промо болон combo хямдрал нэг баганад нийлж харагдана.
    { type: String, value: [order.promo_code, Number(order.combo_discount) > 0 ? 'Combo' : '', Number(order.qty_discount) > 0 ? 'Тоо ширхэг' : ''].filter(Boolean).join(', ') },
    { type: Number, value: (Number(order.discount) || 0) + (Number(order.combo_discount) || 0) + (Number(order.qty_discount) || 0), format: '#,##0' },
    { type: Number, value: Number(order.total) || 0, format: '#,##0' },
    { type: String, value: order.is_paid ? 'Төлөгдсөн' : 'Төлөгдөөгүй' },
    { type: String, value: STATUS_LABELS[order.status] || order.status || '' },
    { type: String, value: DELIVERY_LABELS[order.delivery_method] || order.delivery_method || '' },
    { type: String, value: PAYMENT_LABELS[order.payment_method] || order.payment_method || '' },
    { type: String, value: sourceLabel(order.source) },
    { type: String, value: order.campaign || '' },
  ]
}

export async function exportOrdersToExcel(orders, fileName) {
  const { default: writeExcelFile } = await import('write-excel-file/browser')

  const total = orders.reduce((sum, o) => sum + (Number(o.total) || 0), 0)
  const discountTotal = orders.reduce((sum, o) => sum + (Number(o.discount) || 0) + (Number(o.combo_discount) || 0) + (Number(o.qty_discount) || 0), 0)
  const data = [
    COLUMNS.map((col) => ({ value: col.header, ...HEADER_STYLE })),
    ...orders.map(orderToRow),
    [
      null, null, null, null, null, null, null, null,
      { value: 'Нийт', fontWeight: 'bold' },
      { type: Number, value: discountTotal, format: '#,##0', fontWeight: 'bold' },
      { type: Number, value: total, format: '#,##0', fontWeight: 'bold' },
      null, null, null, null, null, null,
    ],
  ]

  await writeExcelFile(data, {
    sheet: 'Захиалга',
    columns: COLUMNS.map((col) => ({ width: col.width })),
    stickyRowsCount: 1,
  }).toFile(fileName)
}
