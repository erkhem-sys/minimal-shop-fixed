import resend, { isMailConfigured } from '../config/resend.js'
import { getShopInfo, mailFrom } from '../utils/shopInfo.js'
import { dumpDatabase } from '../utils/backup.js'

// Гадны cron үйлчилгээ (жишээ нь cron-job.org) тогтмол хугацаанд энэ
// эндпойнтыг дуудна. Admin JWT шаардахгүй (cron үйлчилгээ нэвтэрч чадахгүй)
// тул оронд нь нууц token-оор хамгаална.
export async function triggerBackup(req, res) {
  if (!process.env.BACKUP_SECRET) {
    return res.status(503).json({ message: 'Нөөцлөлт тохируулагдаагүй байна.' })
  }
  if (req.query.token !== process.env.BACKUP_SECRET) {
    return res.status(401).json({ message: 'Token буруу байна.' })
  }
  if (!isMailConfigured) {
    return res.status(503).json({ message: 'Имэйл тохируулагдаагүй тул нөөцлөлт илгээх боломжгүй.' })
  }

  const dump = await dumpDatabase()
  const dateLabel = dump.generatedAt.slice(0, 10)
  const json = JSON.stringify(dump, null, 2)

  const counts = Object.entries(dump.tables)
    .map(([table, rows]) => `  • ${table}: ${rows.length} мөр`)
    .join('\n')

  const shop = await getShopInfo()
  const { error } = await resend.emails.send({
    from: mailFrom(shop),
    to: process.env.NOTIFY_EMAIL,
    subject: `Өгөгдлийн сангийн нөөцлөлт — ${dateLabel}`,
    text: `Хавсралтад (backup-${dateLabel}.json) өгөгдлийн сангийн бүрэн хуулбар байна.\n\n${counts}\n\nЭнэ файлыг аюулгүй газар (жишээ нь Google Drive) хадгалж байгаарай.`,
    attachments: [
      {
        filename: `backup-${dateLabel}.json`,
        content: Buffer.from(json, 'utf8').toString('base64'),
      },
    ],
  })

  if (error) {
    console.error('Нөөцлөлтийн имэйл илгээхэд алдаа гарлаа:', error)
    return res.status(502).json({ message: 'Нөөцлөлт имэйлээр илгээхэд алдаа гарлаа.' })
  }

  res.json({ message: 'Нөөцлөлт амжилттай имэйлээр илгээгдлээ.', generatedAt: dump.generatedAt })
}
