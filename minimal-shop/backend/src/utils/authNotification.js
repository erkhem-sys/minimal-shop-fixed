import resend, { isMailConfigured } from '../config/resend.js'
import { getShopInfo, mailFrom } from './shopInfo.js'

// Нууц үг сэргээх холбоос бүхий имэйл. Имэйл тохируулаагүй эсвэл илгээхэд алдаа
// гарсан ч хүсэлтийн урсгалд саад болохгүйн тулд дуудагч тал "await"-гүйгээр дуудна.
export async function sendPasswordResetEmail(user, resetUrl) {
  if (!isMailConfigured) return
  const shop = await getShopInfo()

  const body = `Сайн байна уу, ${user.name}!

Та нууц үгээ сэргээх хүсэлт илгээсэн байна. Доорх холбоос дээр дарж шинэ нууц үг тохируулна уу (холбоос 1 цагийн дараа хүчингүй болно):

${resetUrl}

Хэрэв та энэ хүсэлтийг илгээгээгүй бол энэ имэйлийг үл тоомсорлож болно — таны нууц үг өөрчлөгдөхгүй.

Хүндэтгэсэн,
${shop.shopName}`

  try {
    const { error } = await resend.emails.send({
      from: mailFrom(shop),
      to: user.email,
      subject: 'Нууц үг сэргээх хүсэлт',
      text: body,
    })
    if (error) throw error
  } catch (err) {
    console.error('Нууц үг сэргээх имэйл илгээхэд алдаа гарлаа:', err)
  }
}
