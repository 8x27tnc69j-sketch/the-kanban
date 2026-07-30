// POST /api/notify  { name, task, recipients: [chat_id|@username] }
// Шлёт каждому получателю «*Имя* сделал «задача»». Токен бота — в env Vercel.

function escapeMd(s) {
  return String(s).replace(/([*_`[\]])/g, '\\$1')
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  if (req.method === 'OPTIONS') return res.status(204).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' })

  const token = process.env.TELEGRAM_BOT_TOKEN
  if (!token) return res.status(500).json({ error: 'no token' })

  let body = req.body
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body)
    } catch {
      body = {}
    }
  }
  const { name, task, recipients } = body || {}
  if (!task || !Array.isArray(recipients) || recipients.length === 0) {
    return res.status(400).json({ error: 'bad input' })
  }

  const text = `*${escapeMd(name || 'Кто-то')}* сделал «${escapeMd(task)}»`

  const results = await Promise.all(
    recipients.map(async (chatId) => {
      try {
        const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'Markdown' }),
        })
        return r.ok
      } catch {
        return false
      }
    }),
  )

  res.status(200).json({ sent: results.filter(Boolean).length, total: recipients.length })
}
