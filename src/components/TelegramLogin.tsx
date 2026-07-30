import { useState } from 'react'
import { startTelegramLogin } from '../lib/tgLogin'

export function TelegramLogin() {
  const [pending, setPending] = useState(false)
  return (
    <button className="tg-login-btn" onClick={() => startTelegramLogin(setPending)} disabled={pending}>
      {pending ? '⏳ Подтверди в Telegram…' : '✈ Войти через Telegram'}
    </button>
  )
}
