import Anthropic from '@anthropic-ai/sdk'
import pool from '../config/db.js'
import resend, { isMailConfigured } from '../config/resend.js'
import { getShopInfo, mailFrom } from './shopInfo.js'
import { getSystemPrompt } from './messengerPrompt.js'

// Facebook Messenger-ийн AI туслах: үйлчлүүлэгчийн мессежид Claude Haiku-гаар
// хариулна. Мэдэхгүй асуулт/гомдол гарвал ([ХҮН]) эсвэл чатаар захиалга авбал
// ([ЗАХИАЛГА]) эзэнд имэйлээр мэдэгдэнэ. Эзэн өөрөө Messenger-ээс хариулбал
// тухайн хүнтэй bot түр чимээгүй болно — хүн, bot хоёр давхцахгүй.

const MODEL = process.env.MESSENGER_BOT_MODEL || 'claude-haiku-5-5'
// Хувилбар заагаагүй бол Graph тухайн аппын үндсэн хувилбарыг хэрэглэнэ — шинэ
// апп хуучин хувилбар (жишээ нь v24.0) дуудаж чаддаггүй тул ингэх нь найдвартай.
const GRAPH =
  process.env.MESSENGER_GRAPH_URL ||
  `https://graph.facebook.com${process.env.MESSENGER_GRAPH_VERSION ? '/' + process.env.MESSENGER_GRAPH_VERSION : ''}`
const BOT_METADATA = 'manuul-bot' // bot-ын илгээснийг эзний хариултаас ялгах тэмдэг
const HISTORY_LIMIT = 12
const MAX_USER_TEXT = 1000
const MAX_PER_HOUR = 30
const PAUSE_HOURS = Number(process.env.MESSENGER_PAUSE_HOURS) || 12
const DEBOUNCE_MS = Number(process.env.MESSENGER_DEBOUNCE_MS ?? 3000)
const LIKE_STICKER = 369239263222822

// Хэд хэдэн пэйж (Manuul Gear, Manuul Home) нэг bot-той ажиллана. Token бүрээр
// пэйжийн ID-г Graph-аас асууж олно — env-д зөвхөн token-уудаа тавихад хангалттай.
// Хуулж буулгахад орсон зай, шинэ мөр, хашилтыг цэвэрлэнэ.
const cleanToken = (v) => String(v || '').replace(/\s+/g, '').replace(/^['"]+|['"]+$/g, '')
const PAGE_TOKENS = [process.env.MESSENGER_PAGE_TOKEN, process.env.MESSENGER_PAGE_TOKEN_2].map(cleanToken).filter(Boolean)
let pagesPromise = null
function loadPages() {
  pagesPromise ||= Promise.all(
    PAGE_TOKENS.map(async (token) => {
      try {
        const res = await fetch(`${GRAPH}/me?fields=id,name&access_token=${encodeURIComponent(token)}`)
        const me = await res.json().catch(() => ({}))
        if (!me.id) console.error('[messenger] page token шалгахад алдаа:', res.status, JSON.stringify(me.error || me).slice(0, 300))
        return { id: me.id, name: me.name || '', token }
      } catch (err) {
        console.error('[messenger] пэйж шалгахад алдаа:', err.message)
        return { id: undefined, name: '', token }
      }
    })
  ).then((pages) => {
    if (pages.some((p) => !p.id)) pagesPromise = null // дараагийн мессежээр дахин оролдоно
    return pages
  })
  return pagesPromise
}
async function pageFor(pageId) {
  const pages = await loadPages()
  return pages.find((p) => p.id && p.id === pageId) || (pages.length === 1 ? pages[0] : null)
}
const psidPage = new Map() // psid → page ID (хариулахдаа аль пэйжээр явуулахыг мэдэх)

export function isBotConfigured() {
  return Boolean(
    process.env.MESSENGER_BOT_ENABLED === 'true' &&
      process.env.ANTHROPIC_API_KEY &&
      process.env.MESSENGER_PAGE_TOKEN &&
      process.env.MESSENGER_APP_SECRET &&
      process.env.MESSENGER_VERIFY_TOKEN
  )
}

let client = null
const anthropic = () => (client ||= new Anthropic())

// --- DB ---
async function saveMessage(psid, role, text) {
  await pool.query('INSERT INTO messenger_messages (psid, role, text) VALUES ($1, $2, $3)', [psid, role, text])
}

async function pauseThread(psid, reason) {
  await pool.query(
    `INSERT INTO messenger_threads (psid, paused_until, pause_reason) VALUES ($1, NOW() + make_interval(hours => $2), $3)
     ON CONFLICT (psid) DO UPDATE SET paused_until = EXCLUDED.paused_until, pause_reason = EXCLUDED.pause_reason`,
    [psid, PAUSE_HOURS, reason]
  )
}

async function isPaused(psid) {
  const r = await pool.query('SELECT 1 FROM messenger_threads WHERE psid = $1 AND paused_until > NOW()', [psid])
  return r.rowCount > 0
}

async function recentUserCount(psid) {
  const r = await pool.query(
    "SELECT COUNT(*)::int AS n FROM messenger_messages WHERE psid = $1 AND role = 'user' AND created_at > NOW() - INTERVAL '1 hour'",
    [psid]
  )
  return r.rows[0].n
}

async function loadHistory(psid) {
  const r = await pool.query(
    `SELECT role, text FROM messenger_messages WHERE psid = $1 AND created_at > NOW() - INTERVAL '3 days'
     ORDER BY id DESC LIMIT $2`,
    [psid, HISTORY_LIMIT]
  )
  // Claude-д: user/assistant ээлжилсэн, user-ээр эхэлсэн байх ёстой.
  // Эзний (admin) хариултыг assistant тал гэж үзнэ.
  const msgs = []
  for (const row of r.rows.reverse()) {
    const role = row.role === 'user' ? 'user' : 'assistant'
    const last = msgs[msgs.length - 1]
    if (last && last.role === role) last.content += '\n' + row.text
    else msgs.push({ role, content: row.text })
  }
  while (msgs.length && msgs[0].role !== 'user') msgs.shift()
  return msgs
}

// --- Graph API ---
async function graph(path, body, token) {
  const res = await fetch(`${GRAPH}${path}?access_token=${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`Graph ${path} → ${res.status} ${(await res.text()).slice(0, 300)}`)
  return res.json()
}

const senderAction = (psid, action, token) =>
  graph('/me/messages', { recipient: { id: psid }, sender_action: action }, token).catch(() => {})

async function sendText(psid, text, token) {
  await graph(
    '/me/messages',
    { recipient: { id: psid }, messaging_type: 'RESPONSE', message: { text: text.slice(0, 1900), metadata: BOT_METADATA } },
    token
  )
}

async function fetchName(psid, token) {
  try {
    const res = await fetch(`${GRAPH}/${psid}?fields=first_name,last_name&access_token=${encodeURIComponent(token)}`)
    if (!res.ok) return ''
    const p = await res.json()
    return [p.first_name, p.last_name].filter(Boolean).join(' ')
  } catch {
    return ''
  }
}

// --- Имэйл мэдэгдэл ---
async function notifyOwner(psid, kind, page) {
  if (!isMailConfigured) return
  try {
    const [shop, name, rows] = await Promise.all([
      getShopInfo(),
      fetchName(psid, page.token),
      pool.query('SELECT role, text FROM messenger_messages WHERE psid = $1 ORDER BY id DESC LIMIT 14', [psid]),
    ])
    const who = { user: '👤 Үйлчлүүлэгч', assistant: '🤖 Bot', admin: '🧑 Та' }
    const transcript = rows.rows
      .reverse()
      .map((m) => `${who[m.role] || m.role}: ${m.text}`)
      .join('\n\n')
    const where = page.name ? ` (${page.name})` : ''
    const title = (kind === 'order' ? '🛒 Messenger-ээр захиалга ирлээ' : '🙋 Messenger: хүн хариулах хэрэгтэй') + where
    await resend.emails.send({
      from: mailFrom(shop),
      to: process.env.NOTIFY_EMAIL,
      subject: `${title}${name ? ` — ${name}` : ''}`,
      text:
        `${title}\n${name ? `Хэн: ${name}\n` : ''}\n` +
        (kind === 'order'
          ? 'Утсаар залгаж баталгаажуулаад, сайтын admin-д захиалгаа оруулаарай.\n'
          : `Bot энэ хүнтэй ${PAUSE_HOURS} цаг чимээгүй байна — Messenger-ээс өөрөө хариулаарай.\n`) +
        `Inbox: https://business.facebook.com/latest/inbox\n\n--- Яриа ---\n\n${transcript}`,
    })
  } catch (err) {
    console.error('Messenger мэдэгдэл илгээхэд алдаа:', err.message)
  }
}

// --- Хариулт үүсгэх ---
async function askClaude(psid) {
  const system = await getSystemPrompt()
  const messages = await loadHistory(psid)
  if (!messages.length) return null
  const response = await anthropic().messages.create({
    model: MODEL,
    max_tokens: 1024,
    output_config: { effort: 'low' },
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    messages,
  })
  const u = response.usage
  console.log(
    `[messenger] ${response.stop_reason} in=${u.input_tokens} cache_r=${u.cache_read_input_tokens || 0} cache_w=${u.cache_creation_input_tokens || 0} out=${u.output_tokens}`
  )
  if (response.stop_reason === 'refusal') return { text: '', handoff: true, order: false }
  const raw = response.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('')
  const handoff = raw.includes('[ХҮН]')
  const order = raw.includes('[ЗАХИАЛГА]')
  const text = raw
    .replace(/\[ХҮН\]|\[ЗАХИАЛГА\]/g, '')
    .replace(/\*\*/g, '')
    .trim()
  return { text, handoff, order }
}

const FALLBACK = 'Түр хүлээгээрэй, менежер маань удахгүй хариулна 🙏'

async function respond(psid) {
  if (await isPaused(psid)) return
  const page = await pageFor(psidPage.get(psid))
  if (!page) return console.error('[messenger] энэ пэйжийн token алга:', psidPage.get(psid))
  await senderAction(psid, 'typing_on', page.token)
  let result
  try {
    result = await askClaude(psid)
  } catch (err) {
    console.error('[messenger] Claude алдаа:', err.message)
    result = { text: '', handoff: true, order: false }
  }
  if (!result) return
  const text = result.text || FALLBACK
  await sendText(psid, text, page.token)
  await saveMessage(psid, 'assistant', text)
  if (result.order) await notifyOwner(psid, 'order', page)
  if (result.handoff) {
    await pauseThread(psid, 'handoff')
    await notifyOwner(psid, 'handoff', page)
  }
}

// Хүн олон мессежийг дараалан бичдэг — сүүлийнхээс хойш DEBOUNCE_MS чимээгүй
// болмогц нэг л хариулна. Нэг хүний хариултууд дарааллаараа явна.
const timers = new Map()
const chains = new Map()
function scheduleReply(psid) {
  clearTimeout(timers.get(psid))
  timers.set(
    psid,
    setTimeout(() => {
      timers.delete(psid)
      const prev = chains.get(psid) || Promise.resolve()
      const next = prev
        .then(() => respond(psid))
        .catch((err) => console.error('[messenger] хариулахад алдаа:', err.message))
        .finally(() => {
          if (chains.get(psid) === next) chains.delete(psid)
        })
      chains.set(psid, next)
    }, DEBOUNCE_MS)
  )
}

// Facebook заримдаа нэг event-ийг дахин илгээдэг — mid-ээр давхардлыг алгасна.
const seen = new Set()
function firstTime(mid) {
  if (!mid) return true
  if (seen.has(mid)) return false
  seen.add(mid)
  if (seen.size > 2000) seen.delete(seen.values().next().value)
  return true
}

function describeIncoming(message) {
  if (message.text) return message.text.slice(0, MAX_USER_TEXT)
  const atts = message.attachments || []
  if (atts.some((a) => a.payload?.sticker_id === LIKE_STICKER)) return null // 👍 like — хариулахгүй
  if (atts.some((a) => a.type === 'audio')) return '[Дуут мессеж илгээсэн]'
  if (atts.some((a) => a.type === 'image' || a.type === 'video')) return '[Зураг/бичлэг илгээсэн]'
  return null
}

export async function handleMessagingEvent(ev, pageId) {
  const message = ev.message
  // Пэйжээс явсан мессеж (echo): bot-ынх биш бол эзэн өөрөө бичсэн гэсэн үг.
  if (message?.is_echo) {
    if (message.metadata === BOT_METADATA || !firstTime(message.mid)) return
    const psid = ev.recipient?.id
    if (!psid) return
    if (message.text) await saveMessage(psid, 'admin', message.text.slice(0, MAX_USER_TEXT))
    await pauseThread(psid, 'admin')
    return
  }

  const psid = ev.sender?.id
  if (!psid) return
  psidPage.set(psid, pageId || ev.recipient?.id)
  if (psidPage.size > 5000) psidPage.delete(psidPage.keys().next().value)
  let text = null
  if (message) {
    if (!firstTime(message.mid)) return
    text = describeIncoming(message)
  } else if (ev.postback) {
    text = ev.postback.title || 'Сайн байна уу'
  }
  if (!text) return

  await saveMessage(psid, 'user', text)
  if (await isPaused(psid)) return
  if ((await recentUserCount(psid)) > MAX_PER_HOUR) return
  scheduleReply(psid)
}
