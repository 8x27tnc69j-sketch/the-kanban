import { nanoid } from 'nanoid'
import { useAuth } from './useAuth'
import { useBoard } from './store'
import { useDocs } from './useDocs'
import { useStrip } from './useStrip'
import { supabase } from './supabase'

const BOT_USERNAME = 'thekanbanbot'
let polling = false

// Вход через бота: открыть t.me/<bot>?start=auth_<token>, опросить Supabase, залогинить.
// Переиспользуется в топбаре и в общей колонке (кнопка «Войти, чтобы добавлять»).
export function startTelegramLogin(onState?: (pending: boolean) => void) {
  if (!supabase || polling) return
  const token = nanoid(16)
  const rowId = 'auth_' + token
  window.open(`https://t.me/${BOT_USERNAME}?start=${rowId}`, '_blank', 'noopener')
  polling = true
  onState?.(true)
  const startedAt = Date.now()

  const timer = setInterval(async () => {
    if (Date.now() - startedAt > 120000) {
      clearInterval(timer)
      polling = false
      onState?.(false)
      return
    }
    const { data } = await supabase!.from('boards').select('data').eq('id', rowId).maybeSingle()
    const u = (data?.data as { user?: { id: string; name?: string; username?: string } })?.user
    if (u) {
      clearInterval(timer)
      polling = false
      onState?.(false)
      supabase!.from('boards').delete().eq('id', rowId).then(() => {})
      const user = useAuth.getState().loginDirect(u)
      useBoard.getState().setBoardForUser(user.id)
      useDocs.getState().setForUser(user.id)
      useStrip.getState().setForUser(user.id)
    }
  }, 2000)
}
