// POST /api/telegram-webhook — приём апдейтов Telegram.
// 1) /start → отвечает chat_id (для добавления в получатели)
// 2) фото с подписью = точное название задачи → грузит в Storage и кладёт в галерею задачи
// 3) текст (в личке боту, форвард, или в группе с @упоминанием/реплаем) →
//    Claude (Haiku 4.5) извлекает задачу → создаёт её в колонке «Входящие»

const INBOX = 'Входящие'
const WEB_URL = 'https://the-kanban.vercel.app/'
const WIN_URL = 'https://github.com/8x27tnc69j-sketch/the-kanban/releases/download/v1.0.0/Kanban-Setup.exe'

const HELP_TEXT = `*The Ka🐗ban* — доска задач, проектов и вайтбордов. Живёт у тебя на компьютере, в телефоне и прямо в этом чате одновременно — всё синхронизируется. Один столбец канбана — один проект, никаких «планирую, делаю, сделал».

Вот как мной пользоваться:

📥 *Создать задачу из сообщения*
Напиши мне задачу своими словами — или перешли любое сообщение (хоть от коллеги). Я пойму суть и положу задачу в колонку 🐗 «Входящие».

📸 *Добавить фото к задаче*
Пришли фото с подписью — точным названием задачи. Оно появится в галерее этой задачи.

✅ *Получать уведомления о готовом*
В настройках проекта можно включить «Уведомлять бота». Тогда, когда кто-то отмечает задачу выполненной, я напишу указанным людям.

👥 *Сделать проект общим*
Открой ⚙️ в проекте → «Сделать публичным» и пришли ссылку другу. Он войдёт через Telegram — и проект появится у него на доске. Дальше ведёте проект вдвоём: каждый добавляет свои задачи, чужие трогать нельзя, всё обновляется у обоих сразу. (Включаем со дня на день.)

Открывай доску и поехали 👇`

async function tg(token, method, payload) {
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return r.json()
}

let cachedUsername = null
async function getBotUsername(token) {
  if (cachedUsername) return cachedUsername
  try {
    const me = await tg(token, 'getMe', {})
    cachedUsername = me.result && me.result.username
  } catch {
    /* ignore */
  }
  return cachedUsername
}

function genId() {
  return Date.now().toString(36) + Math.round(Math.random() * 1e9).toString(36)
}

// Доска отправителя: личная `u_<tgid>`, если есть id; иначе общая `default`.
function boardIdOf(msg) {
  const id = msg && msg.from && msg.from.id
  return id ? 'u_' + id : 'default'
}

async function fetchBoard(SUPA, SECRET, boardId) {
  const r = await fetch(`${SUPA}/rest/v1/boards?id=eq.${boardId}&select=data`, {
    headers: { apikey: SECRET, Authorization: `Bearer ${SECRET}` },
  })
  const rows = await r.json()
  return (rows[0] && rows[0].data) || { columns: [] }
}

async function saveBoard(SUPA, SECRET, boardId, data) {
  // upsert: создаёт доску, если её ещё нет (юзер ни разу не заходил на сайт)
  await fetch(`${SUPA}/rest/v1/boards`, {
    method: 'POST',
    headers: {
      apikey: SECRET,
      Authorization: `Bearer ${SECRET}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify({ id: boardId, data, updated_at: new Date().toISOString() }),
  })
}

// Сырые данные строки (без дефолта {columns:[]}) — для общих проектов и служебных строк.
async function fetchRow(SUPA, SECRET, id) {
  const r = await fetch(`${SUPA}/rest/v1/boards?id=eq.${id}&select=data`, {
    headers: { apikey: SECRET, Authorization: `Bearer ${SECRET}` },
  })
  const rows = await r.json()
  return (rows[0] && rows[0].data) || null
}

async function deleteRow(SUPA, SECRET, id) {
  await fetch(`${SUPA}/rest/v1/boards?id=eq.${id}`, {
    method: 'DELETE',
    headers: { apikey: SECRET, Authorization: `Bearer ${SECRET}` },
  })
}

function escapeMd(s) {
  return String(s).replace(/([*_`[\]])/g, '\\$1')
}

// Ответ автора на вопрос к задаче: reply на сообщение-вопрос бота.
// Возвращает true, если апдейт был ответом (тогда дальше как задачу его не обрабатываем).
async function handleQuestionAnswer(msg, env, chatId) {
  const { token, SUPA, SECRET } = env
  if (!SUPA || !SECRET) return false
  const replyId = msg.reply_to_message && msg.reply_to_message.message_id
  if (!replyId) return false

  const mapId = `qmsg_${chatId}_${replyId}`
  const map = await fetchRow(SUPA, SECRET, mapId)
  if (!map || !map.shareId) return false // обычный реплай, не наш вопрос

  const answer = (msg.text || msg.caption || '').trim()
  if (!answer) return false

  const sharedRowId = 's_' + map.shareId
  const shared = await fetchRow(SUPA, SECRET, sharedRowId)
  if (!shared || !shared.column) {
    await deleteRow(SUPA, SECRET, mapId)
    await tg(token, 'sendMessage', { chat_id: chatId, text: 'Не нашёл этот проект — возможно, он удалён.' })
    return true
  }

  const pool = [...(shared.column.tasks || []), ...(shared.column.done || [])]
  const task = pool.find((t) => t.id === map.taskId)
  if (!task) {
    await deleteRow(SUPA, SECRET, mapId)
    await tg(token, 'sendMessage', { chat_id: chatId, text: 'Задача уже не найдена в проекте.' })
    return true
  }

  task.questions = Array.isArray(task.questions) ? task.questions : []
  const q = task.questions.find((x) => x.id === map.questionId)
  if (q) {
    q.answer = answer
    q.answeredAt = Date.now()
  }

  await saveBoard(SUPA, SECRET, sharedRowId, shared)
  await deleteRow(SUPA, SECRET, mapId)
  await tg(token, 'sendMessage', {
    chat_id: chatId,
    text: `✅ Записал твой ответ в канбан к задаче «${map.taskTitle}».`,
  })

  // Уведомить того, кто спрашивал.
  if (map.askerId) {
    const authorName =
      [msg.from && msg.from.first_name, msg.from && msg.from.last_name].filter(Boolean).join(' ') ||
      'Автор'
    await tg(token, 'sendMessage', {
      chat_id: map.askerId,
      text: `💬 *${escapeMd(authorName)}* ответил на твой вопрос к задаче «${escapeMd(map.taskTitle)}»:\n\n${escapeMd(answer)}`,
      parse_mode: 'Markdown',
    })
  }
  return true
}

// --- Claude: извлечь задачу из произвольного сообщения --------------------
async function extractTask(text, ANTHROPIC) {
  const fallback = { title: text.slice(0, 80), note: text.length > 80 ? text : '' }
  if (!ANTHROPIC) return fallback
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': ANTHROPIC,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5',
        max_tokens: 300,
        system:
          'Ты превращаешь сообщение в одну задачу для канбан-доски. ' +
          'title — короткий императивный заголовок задачи на русском (до 8 слов). ' +
          'note — важные детали из сообщения (срок, контекст, имена, ссылки) или пустая строка. ' +
          'Не придумывай ничего, чего нет в сообщении.',
        output_config: {
          format: {
            type: 'json_schema',
            schema: {
              type: 'object',
              properties: { title: { type: 'string' }, note: { type: 'string' } },
              required: ['title', 'note'],
              additionalProperties: false,
            },
          },
        },
        messages: [{ role: 'user', content: `Сообщение:\n${text}` }],
      }),
    })
    const data = await r.json()
    const block = (data.content || []).find((b) => b.type === 'text')
    if (block) {
      const parsed = JSON.parse(block.text)
      if (parsed && parsed.title) return { title: parsed.title, note: parsed.note || '' }
    }
  } catch (e) {
    console.error('[claude] extract failed', e)
  }
  return fallback
}

async function handleTextTask(msg, rawText, env, chatId) {
  const { token, SUPA, SECRET, ANTHROPIC } = env

  // В группе — только если бота явно упомянули (@bot). В личке/форварде — всегда.
  const isPrivate = msg.chat && msg.chat.type === 'private'
  if (!isPrivate) {
    const uname = await getBotUsername(token)
    const mentioned = uname && new RegExp('@' + uname + '\\b', 'i').test(rawText)
    if (!mentioned) return
  }

  // Источник: если это реплай на сообщение — берём текст того сообщения.
  let source = ''
  if (msg.reply_to_message && (msg.reply_to_message.text || msg.reply_to_message.caption)) {
    source = msg.reply_to_message.text || msg.reply_to_message.caption
  } else {
    source = rawText
  }
  source = source.replace(/@\w+/g, '').trim() // убрать упоминания бота
  if (!source) {
    await tg(token, 'sendMessage', { chat_id: chatId, text: 'Не нашёл текст для задачи.' })
    return
  }

  const { title, note } = await extractTask(source, ANTHROPIC)

  const boardId = boardIdOf(msg)
  const data = await fetchBoard(SUPA, SECRET, boardId)
  if (!Array.isArray(data.columns)) data.columns = []

  const inbox = ensureInbox(data)
  inbox.tasks.push({ id: genId(), title, note: note || undefined })

  await saveBoard(SUPA, SECRET, boardId, data)
  await tg(token, 'sendMessage', { chat_id: chatId, text: `✅ Добавил в «${INBOX}»: «${title}»` })
}

async function uploadToStorage(env, bytes, objectName, mime) {
  const { SUPA, SECRET } = env
  const safe = encodeURIComponent(objectName)
  const up = await fetch(`${SUPA}/storage/v1/object/task-photos/${safe}`, {
    method: 'POST',
    headers: { apikey: SECRET, Authorization: `Bearer ${SECRET}`, 'Content-Type': mime },
    body: bytes,
  })
  if (!up.ok) return null
  return `${SUPA}/storage/v1/object/public/task-photos/${safe}`
}

function findTaskByTitle(data, title) {
  const want = title.trim().toLowerCase()
  for (const col of data.columns) {
    for (const t of col.tasks || []) {
      if ((t.title || '').trim().toLowerCase() === want) return t
    }
  }
  return null
}

function ensureInbox(data) {
  let inbox = data.columns.find((c) => (c.title || '').trim().toLowerCase() === INBOX.toLowerCase())
  if (!inbox) {
    inbox = { id: genId(), title: INBOX, tasks: [], done: [] }
    data.columns.push(inbox)
  }
  if (!Array.isArray(inbox.tasks)) inbox.tasks = []
  return inbox
}

// Скачать файл Telegram по file_id (Bot API качает до ~20 МБ).
async function downloadTgFile(token, fileId) {
  const f = await tg(token, 'getFile', { file_id: fileId })
  const filePath = f.result && f.result.file_path
  if (!filePath) return null
  const resp = await fetch(`https://api.telegram.org/file/bot${token}/${filePath}`)
  if (!resp.ok) return null
  return { bytes: Buffer.from(await resp.arrayBuffer()), path: filePath }
}

// Прикрепить вложение: к задаче по точной подписи, иначе создать новую во «Входящие».
async function attachToTask(env, chatId, boardId, { publicUrl, name, isImage, caption }) {
  const { token, SUPA, SECRET } = env
  const data = await fetchBoard(SUPA, SECRET, boardId)
  if (!Array.isArray(data.columns)) data.columns = []
  const add = (task) => {
    if (isImage) {
      task.images = Array.isArray(task.images) ? task.images : []
      task.images.push(publicUrl)
    } else {
      task.files = Array.isArray(task.files) ? task.files : []
      task.files.push({ url: publicUrl, name: name || 'файл' })
    }
  }
  const matched = caption ? findTaskByTitle(data, caption) : null
  if (matched) {
    add(matched)
    await saveBoard(SUPA, SECRET, boardId, data)
    await tg(token, 'sendMessage', {
      chat_id: chatId,
      text: `📎 ${isImage ? 'Фото' : 'Файл'} добавлен в задачу «${matched.title}».`,
    })
  } else {
    const title = (caption || (isImage ? 'Фото' : name) || 'Вложение').trim()
    const inbox = ensureInbox(data)
    const task = { id: genId(), title }
    add(task)
    inbox.tasks.push(task)
    await saveBoard(SUPA, SECRET, boardId, data)
    await tg(token, 'sendMessage', {
      chat_id: chatId,
      text: `🐗 Создал задачу «${title}» во «${INBOX}» с ${isImage ? 'фото' : 'файлом'}.`,
    })
  }
}

async function handlePhoto(msg, env, chatId) {
  const { token } = env
  const caption = (msg.caption || '').trim()
  const fileId = msg.photo[msg.photo.length - 1].file_id
  const dl = await downloadTgFile(token, fileId)
  if (!dl) {
    await tg(token, 'sendMessage', { chat_id: chatId, text: 'Не смог скачать фото.' })
    return
  }
  const ext = (dl.path.split('.').pop() || 'jpg').toLowerCase()
  const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`
  const objectName = `${Date.now()}-${Math.round(Math.random() * 1e6)}.${ext}`
  const publicUrl = await uploadToStorage(env, dl.bytes, objectName, mime)
  if (!publicUrl) {
    await tg(token, 'sendMessage', { chat_id: chatId, text: 'Не смог загрузить фото в хранилище.' })
    return
  }
  await attachToTask(env, chatId, boardIdOf(msg), { publicUrl, isImage: true, caption })
}

// Любой файл: document / video / audio / voice / animation.
async function handleMedia(msg, media, env, chatId) {
  const { token } = env
  const caption = (msg.caption || '').trim()
  if (media.file_size && media.file_size > 20 * 1024 * 1024) {
    await tg(token, 'sendMessage', {
      chat_id: chatId,
      text: 'Файл больше 20 МБ — Telegram не даёт ботам качать такие. Прикрепи его прямо в задаче на сайте.',
    })
    return
  }
  const dl = await downloadTgFile(token, media.file_id)
  if (!dl) {
    await tg(token, 'sendMessage', { chat_id: chatId, text: 'Не смог скачать файл.' })
    return
  }
  const pathExt = (dl.path.split('.').pop() || '').toLowerCase()
  const fileName = media.file_name || `вложение${pathExt ? '.' + pathExt : ''}`
  const ext = (fileName.split('.').pop() || pathExt || 'bin').toLowerCase()
  const objectName = `${Date.now()}-${Math.round(Math.random() * 1e6)}.${ext}`
  const mime = media.mime_type || 'application/octet-stream'
  const publicUrl = await uploadToStorage(env, dl.bytes, objectName, mime)
  if (!publicUrl) {
    await tg(token, 'sendMessage', { chat_id: chatId, text: 'Не смог загрузить файл в хранилище.' })
    return
  }
  const isImage = mime.startsWith('image/')
  await attachToTask(env, chatId, boardIdOf(msg), { publicUrl, name: fileName, isImage, caption })
}

async function sendOnboarding(token, chatId) {
  await tg(token, 'sendMessage', {
    chat_id: chatId,
    text: 'Привет! Я The Ka🐗ban.\n\nСначала возьми приложение на компьютер (или открой в браузере) — выбери систему:',
    reply_markup: {
      inline_keyboard: [
        [
          { text: '🪟 Windows', callback_data: 'dl_win' },
          { text: '🍎 macOS', callback_data: 'dl_mac' },
        ],
        [{ text: '🌐 Открыть в браузере', callback_data: 'dl_web' }],
      ],
    },
  })
}

async function handleCallback(cq, env) {
  const { token } = env
  const chatId = cq.message && cq.message.chat.id
  await tg(token, 'answerCallbackQuery', { callback_query_id: cq.id })
  if (!chatId) return

  if (cq.data === 'dl_win') {
    await tg(token, 'sendMessage', {
      chat_id: chatId,
      text: `🪟 Windows-версия:\n${WIN_URL}\n\nПри первом запуске Windows покажет окно «SmartScreen» — нажми «Подробнее» → «Выполнить в любом случае» (это нормально для приложений без платной подписи).`,
    })
  } else if (cq.data === 'dl_mac') {
    await tg(token, 'sendMessage', {
      chat_id: chatId,
      text: `🍎 Нативная macOS-сборка ещё готовится. Пока открывай в браузере — работает так же и ставится как приложение (в Safari/Chrome: «Поделиться»/⋮ → «На экран Домой» / «Установить»):\n${WEB_URL}`,
    })
  } else {
    await tg(token, 'sendMessage', { chat_id: chatId, text: `🌐 Веб-версия:\n${WEB_URL}` })
  }

  await tg(token, 'sendMessage', {
    chat_id: chatId,
    text: HELP_TEXT,
    parse_mode: 'Markdown',
    reply_markup: { inline_keyboard: [[{ text: '🐗 Открыть доску', url: WEB_URL }]] },
  })
  await tg(token, 'sendMessage', {
    chat_id: chatId,
    text: `P.S. чтобы получать уведомления о выполненных задачах — добавь этот chat_id в Настройки → получатели:\n\`${chatId}\``,
    parse_mode: 'Markdown',
  })
}

// Вход через бота: /start auth_<token> → записываем подтверждённого юзера в auth-строку.
async function handleAuthLogin(msg, rowId, env) {
  const { token, SUPA, SECRET } = env
  const from = msg.from || {}
  const user = {
    id: String(from.id),
    name: [from.first_name, from.last_name].filter(Boolean).join(' ') || from.username || 'Профиль',
    username: from.username || '',
    photo: '',
  }
  await fetch(`${SUPA}/rest/v1/boards`, {
    method: 'POST',
    headers: {
      apikey: SECRET,
      Authorization: `Bearer ${SECRET}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify({ id: rowId, data: { user, ts: Date.now() }, updated_at: new Date().toISOString() }),
  })
  await tg(token, 'sendMessage', {
    chat_id: msg.chat.id,
    text: '✅ Вход подтверждён! Возвращайся на сайт The Ka🐗ban — ты уже внутри.',
  })
}

async function handle(update, env) {
  const { token } = env
  if (update.callback_query) {
    await handleCallback(update.callback_query, env)
    return
  }
  const msg = update.message || update.channel_post
  if (!msg) return
  const chatId = msg.chat.id

  if (msg.text && msg.text.trim().startsWith('/start')) {
    const param = msg.text.trim().split(/\s+/)[1]
    if (param && param.startsWith('auth_')) {
      await handleAuthLogin(msg, param, env)
      return
    }
    await sendOnboarding(token, chatId)
    return
  }

  if (msg.photo && msg.photo.length) {
    await handlePhoto(msg, env, chatId)
    return
  }

  const media = msg.document || msg.video || msg.audio || msg.voice || msg.animation
  if (media) {
    await handleMedia(msg, media, env, chatId)
    return
  }

  // Ответ автора на вопрос к задаче (reply на сообщение-вопрос бота) — раньше разбора задачи.
  if (msg.reply_to_message) {
    const answered = await handleQuestionAnswer(msg, env, chatId)
    if (answered) return
  }

  const text = msg.text || msg.caption
  if (text && text.trim()) {
    await handleTextTask(msg, text, env, chatId)
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(200).end('ok')
  let update = req.body
  if (typeof update === 'string') {
    try {
      update = JSON.parse(update)
    } catch {
      update = {}
    }
  }
  try {
    await handle(update || {}, {
      token: process.env.TELEGRAM_BOT_TOKEN,
      SUPA: process.env.SUPABASE_URL,
      SECRET: process.env.SUPABASE_SECRET,
      ANTHROPIC: process.env.ANTHROPIC_KEY,
    })
  } catch (e) {
    console.error('webhook error', e)
  }
  res.status(200).json({ ok: true })
}
