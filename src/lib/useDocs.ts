import { create } from 'zustand'
import { nanoid } from 'nanoid'
import type { SyncStatus } from '../types'
import { supabase } from './supabase'

const LS_KEY = 'kanban-docs-v1'
const AUTH_KEY = 'kanban-auth'

export interface Doc {
  id: string
  title: string
  /** HTML содержимого (contenteditable). */
  html: string
  updatedAt: number
}

function boardIdFromAuth(): string {
  try {
    const raw = localStorage.getItem(AUTH_KEY)
    if (raw) {
      const u = JSON.parse(raw)
      if (u?.id) return 'u_' + u.id
    }
  } catch {
    /* ignore */
  }
  return 'default'
}

function normalize(arr: Partial<Doc>[] | undefined): Doc[] {
  return (arr ?? []).map((d) => ({
    id: d.id ?? nanoid(),
    title: d.title ?? '',
    html: d.html ?? '',
    updatedAt: d.updatedAt ?? 0,
  }))
}

function loadLocal(): Doc[] {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as { docs?: Partial<Doc>[] }
      if (parsed?.docs) return normalize(parsed.docs)
    }
  } catch {
    /* ignore */
  }
  return []
}

// --- remote sync (тот же паттерн, что у доски; строка boards `docs_<boardId>`) ---
let pushTimer: ReturnType<typeof setTimeout> | undefined
let suppressPush = false
let lastSerialized = ''
let channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null
let currentRowId = 'docs_default'

function pushRemote(docs: Doc[]) {
  const serialized = JSON.stringify({ docs })
  localStorage.setItem(LS_KEY, serialized)
  lastSerialized = serialized
  if (!supabase || suppressPush) return
  clearTimeout(pushTimer)
  pushTimer = setTimeout(() => {
    supabase!
      .from('boards')
      .upsert({ id: currentRowId, data: { docs }, updated_at: new Date().toISOString() })
      .then(({ error }) => {
        if (error) console.error('[docs] push failed', error.message)
      })
  }, 400)
}

interface DocsState {
  docs: Doc[]
  syncStatus: SyncStatus
  addDoc: () => string
  updateDoc: (id: string, patch: Partial<Pick<Doc, 'title' | 'html'>>) => void
  deleteDoc: (id: string) => void
  initSync: () => void
  setForUser: (userId: string) => void
  logoutDocs: () => void
}

export const useDocs = create<DocsState>((set, get) => {
  const commit = (docs: Doc[]) => {
    set({ docs })
    pushRemote(docs)
  }

  const connect = (boardId: string) => {
    const rowId = 'docs_' + boardId
    if (!supabase) return
    if (rowId === currentRowId && channel) return
    try {
      if (channel) {
        supabase.removeChannel(channel)
        channel = null
      }
      currentRowId = rowId
      lastSerialized = ''
      set({ syncStatus: 'connecting' })

      const applyRemote = (arr: Partial<Doc>[]) => {
        const docs = normalize(arr)
        const serialized = JSON.stringify({ docs })
        if (serialized === lastSerialized) return
        suppressPush = true
        lastSerialized = serialized
        localStorage.setItem(LS_KEY, serialized)
        set({ docs })
        suppressPush = false
      }

      supabase
        .from('boards')
        .select('data')
        .eq('id', rowId)
        .maybeSingle()
        .then(({ data, error }) => {
          if (error) {
            console.error('[docs] load failed', error.message)
            set({ syncStatus: 'error' })
            return
          }
          if (data?.data?.docs) applyRemote(data.data.docs)
          else if (get().docs.length) pushRemote(get().docs) // перенос локальных в новую строку
          else set({ syncStatus: 'synced' })
        })

      channel = supabase
        .channel('docs-' + boardId)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'boards', filter: `id=eq.${rowId}` },
          (payload) => {
            const next = (payload.new as { data?: { docs?: Partial<Doc>[] } })?.data
            if (next?.docs) applyRemote(next.docs)
          },
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') set({ syncStatus: 'synced' })
          else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') set({ syncStatus: 'error' })
        })
    } catch (e) {
      console.error('[docs] connect threw', e)
      set({ syncStatus: 'error' })
    }
  }

  return {
    docs: loadLocal(),
    syncStatus: supabase ? 'connecting' : 'local',

    addDoc: () => {
      const id = nanoid()
      const doc: Doc = { id, title: '', html: '', updatedAt: Date.now() }
      commit([doc, ...get().docs])
      return id
    },

    updateDoc: (id, patch) =>
      commit(
        get().docs.map((d) => (d.id === id ? { ...d, ...patch, updatedAt: Date.now() } : d)),
      ),

    deleteDoc: (id) => commit(get().docs.filter((d) => d.id !== id)),

    initSync: () => connect(boardIdFromAuth()),
    setForUser: (userId) => connect('u_' + userId),
    logoutDocs: () => connect('default'),
  }
})
