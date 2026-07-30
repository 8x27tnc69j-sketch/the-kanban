import { create } from 'zustand'

const KEY = 'kanban-auth'
const ENDPOINT = (import.meta.env.VITE_AUTH_URL as string) || '/api/tg-auth'

export interface AuthUser {
  id: string
  name: string
  username: string
  photo: string
}

interface AuthState {
  user: AuthUser | null
  /** Принимает объект от Telegram-виджета, валидирует на сервере, сохраняет. */
  login: (tgUser: Record<string, unknown>) => Promise<AuthUser | null>
  /** Вход через бота: юзер уже подтверждён ботом (записан в auth-строку). */
  loginDirect: (u: { id: string; name?: string; username?: string; photo?: string }) => AuthUser
  logout: () => void
}

function load(): AuthUser | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as AuthUser) : null
  } catch {
    return null
  }
}

export const useAuth = create<AuthState>((set) => ({
  user: load(),
  login: async (tgUser) => {
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tgUser),
      })
      const j = await res.json()
      if (!j.ok) return null
      const user: AuthUser = {
        id: j.user.id,
        name: [j.user.first_name, j.user.last_name].filter(Boolean).join(' ') || j.user.username || 'Профиль',
        username: j.user.username || '',
        photo: j.user.photo_url || '',
      }
      localStorage.setItem(KEY, JSON.stringify(user))
      set({ user })
      return user
    } catch {
      return null
    }
  },
  loginDirect: (u) => {
    const user: AuthUser = {
      id: String(u.id),
      name: u.name || u.username || 'Профиль',
      username: u.username || '',
      photo: u.photo || '',
    }
    localStorage.setItem(KEY, JSON.stringify(user))
    set({ user })
    return user
  },
  logout: () => {
    localStorage.removeItem(KEY)
    set({ user: null })
  },
}))
