// POST /api/qa — вопросы к задачам общих проектов.
//   { action: 'ask', shareId, taskId, questionId, askerId, askerName, taskTitle, authorChatId }
//     → DM автору задачи + сохраняет связь message_id→вопрос (строка qmsg_<chat>_<msg>),
//       чтобы ответ-реплай в Telegram попал обратно в канбан.
//   { action: 'answer', askerChatId, authorName, taskTitle, answer }
//     → DM спросившему, что на его вопрос ответили (когда автор отвечает прямо в интерфейсе).

function escapeMd(s) {
  return String(s).replace(/([*_`[\]])/g, '\\$1')
}

async function tg(token, method, payload) {
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return r.json()
}

async function saveRow(SUPA, SECRET, id, data) {
  await fetch(`${SUPA}/rest/v1/boards`, {
    method: 'POST',
    headers: {
      apikey: SECRET,
      Authorization: `Bearer ${SECRET}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify({ id, data, updated_at: new Date().toISOString() }),
  })
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  if (req.method === 'OPTIONS') return res.status(204).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' })

  const token = process.env.TELEGRAM_BOT_TOKEN
  const SUPA = process.env.SUPABASE_URL
  const SECRET = process.env.SUPABASE_SECRET
  if (!token) return res.status(500).json({ error: 'no token' })

  let body = req.body
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body)
    } catch {
      body = {}
    }
  }
  body = body || {}

  try {
    if (body.action === 'ask') {
      const { shareId, taskId, questionId, askerId, askerName, taskTitle, authorChatId } = body
      if (!shareId || !taskId || !questionId || !taskTitle || !authorChatId) {
        return res.status(400).json({ error: 'bad input' })
      }
      const text =
        `❓ *${escapeMd(askerName || 'Коллега')}* спрашивает: когда будет готово к задаче «${escapeMd(taskTitle)}»?\n\n` +
        `Ответьте прямо на это сообщение — и я отмечу ваш ответ в канбане.`
      const sent = await tg(token, 'sendMessage', {
        chat_id: authorChatId,
        text,
        parse_mode: 'Markdown',
      })
      const messageId = sent && sent.result && sent.result.message_id
      if (!sent.ok || !messageId) {
        return res.status(200).json({ delivered: false, reason: sent.description || 'send failed' })
      }
      // Связь reply→вопрос: ключ по (чат автора, id сообщения бота).
      if (SUPA && SECRET) {
        await saveRow(SUPA, SECRET, `qmsg_${authorChatId}_${messageId}`, {
          shareId,
          taskId,
          questionId,
          askerId: askerId || '',
          taskTitle,
        })
      }
      return res.status(200).json({ delivered: true })
    }

    if (body.action === 'mention') {
      const { memberChatId, byName, taskTitle, comment } = body
      if (!memberChatId || !taskTitle) return res.status(400).json({ error: 'bad input' })
      const text =
        `🔔 *${escapeMd(byName || 'Коллега')}* отметил вас в задаче «${escapeMd(taskTitle)}»` +
        (comment ? `:\n\n${escapeMd(comment)}` : '')
      const sent = await tg(token, 'sendMessage', {
        chat_id: memberChatId,
        text,
        parse_mode: 'Markdown',
      })
      return res.status(200).json({ delivered: !!sent.ok })
    }

    if (body.action === 'answer') {
      const { askerChatId, authorName, taskTitle, answer } = body
      if (!askerChatId || !taskTitle || !answer) {
        return res.status(400).json({ error: 'bad input' })
      }
      const text =
        `💬 *${escapeMd(authorName || 'Автор')}* ответил на твой вопрос к задаче «${escapeMd(taskTitle)}»:\n\n` +
        `${escapeMd(answer)}`
      const sent = await tg(token, 'sendMessage', {
        chat_id: askerChatId,
        text,
        parse_mode: 'Markdown',
      })
      return res.status(200).json({ delivered: !!sent.ok })
    }

    return res.status(400).json({ error: 'unknown action' })
  } catch (e) {
    console.error('[qa] error', e)
    return res.status(200).json({ delivered: false })
  }
}
