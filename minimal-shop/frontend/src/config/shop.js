// Дэлгүүрийн үндсэн мэдээлэл. Admin → Тохиргоо → "Дэлгүүрийн мэдээлэл"-ээс
// солигдоно; энд байгаа нь admin хараахан бөглөөгүй үед болон хуудас анх
// ачаалах агшинд харагдах утга. Шинэ дэлгүүр гаргахдаа VITE_SHOP_* env-ээр
// өгвөл ачаалах агшинд ч зөв нэр харагдана.
const env = import.meta.env

export const SHOP_DEFAULTS = {
  shopName: env.VITE_SHOP_NAME || 'Manuul Gear',
  shopPhone: env.VITE_SHOP_PHONE || '91901642',
  shopEmail: env.VITE_SHOP_EMAIL || 'manuulgear@gmail.com',
  shopFacebookUrl: env.VITE_SHOP_FACEBOOK_URL || 'https://facebook.com/minimalhergleeshop',
  shopDescription:
    env.VITE_SHOP_DESCRIPTION ||
    'Гэр, ажлын байран дахь өдөр тутмын хэрэгцээт зүйлсийг олж өгдөг жижиг дэлгүүр. Илүүц зүйлгүй — зөвхөн ашиглах л бараа.',
}

// Дэд брэнд: гэр ахуйн бараа "Manuul Home" гэсэн тусдаа шар хуудастай, header-т
// "GEAR | HOME" сонголт гарна. Шинэ (өөр) дэлгүүрт хэрэггүй бол VITE_HOME_BRAND=off.
export const HOME_BRAND = {
  enabled: env.VITE_HOME_BRAND !== 'off',
  path: '/manuul-home',
  title: env.VITE_HOME_BRAND_TITLE || 'Manuul Home',
  mainLabel: env.VITE_MAIN_BRAND_LABEL || 'GEAR',
  homeLabel: env.VITE_HOME_BRAND_LABEL || 'HOME',
  categories: ['home'],
}

// Нүүр хуудасны хөтчийн табын гарчигт нэрийн ард бичигдэнэ.
export const SHOP_TAGLINE = env.VITE_SHOP_TAGLINE || 'Зөв хэрэгсэл, хялбар амьдрал'

// "91901642" → "9190 1642" (8 оронтой бол), бусад үед байгаагаар нь.
export function formatPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  return digits.length === 8 ? `${digits.slice(0, 4)} ${digits.slice(4)}` : String(phone || '')
}

export function telHref(phone) {
  return `tel:${String(phone || '').replace(/[^\d+]/g, '')}`
}

// Лого хажууд хоёр мөрөөр: эхний үг том, үлдсэн нь доор жижгээр ("MANUUL" / "GEAR").
export function logoLines(name) {
  const words = String(name || '').trim().split(/\s+/)
  return [(words[0] || '').toUpperCase(), words.slice(1).join(' ').toUpperCase()]
}
