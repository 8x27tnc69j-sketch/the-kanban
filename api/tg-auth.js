// POST /api/tg-auth — проверка данных Telegram Login Widget.
// Подпись валидируется HMAC-SHA256 с ключом SHA256(bot_token). Токен — серверно.

const crypto = require('crypto')

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  if (req.method === 'OPTIONS') return res.status(204).end()
  if (req.method !== 'POST') return res.status(405).json({ ok: false })

  const token = process.env.TELEGRAM_BOT_TOKEN
  if (!token) return res.status(500).json({ ok: false, error: 'no token' })

  let data = req.body
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data)
    } catch {
      data = {}
    }
  }
  if (!data || !data.hash || !data.id) return res.status(400).json({ ok: false })

  const { hash, ...fields } = data
  const dataCheckString = Object.keys(fields)
    .sort()
    .map((k) => `${k}=${fields[k]}`)
    .join('\n')
  const secret = crypto.createHash('sha256').update(token).digest()
  const hmac = crypto.createHmac('sha256', secret).update(dataCheckString).digest('hex')

  if (hmac !== hash) return res.status(401).json({ ok: false, error: 'bad signature' })

  // не старше суток
  if (data.auth_date && Date.now() / 1000 - Number(data.auth_date) > 86400) {
    return res.status(401).json({ ok: false, error: 'expired' })
  }

  res.status(200).json({
    ok: true,
    user: {
      id: String(data.id),
      first_name: data.first_name || '',
      last_name: data.last_name || '',
      username: data.username || '',
      photo_url: data.photo_url || '',
    },
  })
}
