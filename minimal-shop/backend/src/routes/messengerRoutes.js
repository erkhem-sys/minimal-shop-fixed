import express from 'express'
import crypto from 'crypto'
import { isBotConfigured, handleMessagingEvent } from '../utils/messengerBot.js'

// Facebook Messenger webhook. MESSENGER_* болон ANTHROPIC_API_KEY env тохируулаагүй
// (эсвэл MESSENGER_BOT_ENABLED=true биш) бол идэвхгүй — 404 буцаана.
const router = express.Router()

// Meta webhook-ийг баталгаажуулах (нэг удаа, тохируулах үед).
router.get('/webhook', (req, res) => {
  if (!isBotConfigured()) return res.sendStatus(404)
  const ok = req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === process.env.MESSENGER_VERIFY_TOKEN
  if (!ok) return res.sendStatus(403)
  res.type('text/plain').send(String(req.query['hub.challenge'] || ''))
})

function validSignature(raw, header) {
  if (!header || !header.startsWith('sha256=')) return false
  const expected = crypto.createHmac('sha256', process.env.MESSENGER_APP_SECRET).update(raw).digest('hex')
  const given = header.slice(7)
  return given.length === expected.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected))
}

// Мессеж хүлээн авах. Гарын үсгийг (X-Hub-Signature-256) түүхий body дээр шалгана,
// тэгээд Meta-д шууд 200 буцааж, хариултыг ард нь үүсгэнэ.
router.post('/webhook', express.raw({ type: 'application/json', limit: '200kb' }), (req, res) => {
  if (!isBotConfigured()) return res.sendStatus(404)
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0)
  if (!validSignature(raw, req.get('x-hub-signature-256'))) {
    console.error('[messenger] гарын үсэг таарсангүй — MESSENGER_APP_SECRET-ийг шалгана уу')
    return res.sendStatus(403)
  }
  console.log('[messenger] webhook ирлээ')

  let body
  try {
    body = JSON.parse(raw.toString('utf8'))
  } catch {
    return res.sendStatus(400)
  }
  res.sendStatus(200)
  if (body.object !== 'page') return

  for (const entry of body.entry || []) {
    for (const ev of entry.messaging || []) {
      handleMessagingEvent(ev, entry.id).catch((err) => console.error('[messenger] event алдаа:', err.message))
    }
  }
})

export default router
