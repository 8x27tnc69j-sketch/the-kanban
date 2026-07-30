import { create } from 'zustand'

// Настройки уведомлений Telegram. Хранятся локально; позже могут синкаться.
// Токен бота тут НЕ хранится — он живёт серверно (Vercel env).

const KEY = 'kanban-settings-v1'

interface Persisted {
  senderName: string
  recipients: string[] // chat_id или @username, которые уже написали боту
  avatar: string // data-URL фото профиля или ''
}

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { senderName: '', recipients: [], avatar: '', ...JSON.parse(raw) }
  } catch {
    /* ignore */
  }
  return { senderName: '', recipients: [], avatar: '' }
}

interface SettingsState extends Persisted {
  setSenderName: (name: string) => void
  addRecipient: (value: string) => void
  removeRecipient: (value: string) => void
  setAvatar: (dataUrl: string) => void
}

function persist(state: Persisted) {
  localStorage.setItem(
    KEY,
    JSON.stringify({ senderName: state.senderName, recipients: state.recipients, avatar: state.avatar }),
  )
}

export const useSettings = create<SettingsState>((set, get) => ({
  ...load(),
  setAvatar: (dataUrl) => {
    set({ avatar: dataUrl })
    persist(get())
  },
  setSenderName: (name) => {
    set({ senderName: name })
    persist(get())
  },
  addRecipient: (value) => {
    const v = value.trim().replace(/\s+/g, '')
    if (!v || get().recipients.includes(v)) return
    set({ recipients: [...get().recipients, v] })
    persist(get())
  },
  removeRecipient: (value) => {
    set({ recipients: get().recipients.filter((r) => r !== value) })
    persist(get())
  },
}))
