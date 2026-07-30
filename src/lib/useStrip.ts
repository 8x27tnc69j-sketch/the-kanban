import { create } from 'zustand'
import { nanoid } from 'nanoid'
import type { Task, SyncStatus } from '../types'
import { supabase } from './supabase'

const LS_KEY = 'kanban-strip-v1'
const AUTH_KEY = 'kanban-auth'

/** Задача «Ленты» — квадратная карточка. То же, что обычная задача + флаг выполнено. */
export interface StripTask extends Task {
  done?: boolean
  /** Цвет-подсветка карточки (hex) — чтобы выделить среди остальных. */
  color?: string
}

/** Ряд «Ленты» — горизонтальная линия квадратных карточек. */
export interface StripRow {
  id: string
  /** Кастомное имя ряда; если пусто — показываем «Ряд N». */
  title?: string
  tasks: StripTask[]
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

function normalizeTasks(arr: Partial<StripTask>[] | undefined): StripTask[] {
  return (arr ?? []).map((t) => ({
    id: t.id ?? nanoid(),
    title: t.title ?? '',
    description: t.description,
    note: t.note,
    images: t.images,
    files: t.files,
    done: t.done,
    color: t.color,
  }))
}

/** Читает и старый плоский формат `{tasks}`, и новый `{rows}`. Всегда ≥1 ряд. */
function rowsFrom(data: unknown): StripRow[] {
  const obj = data as {
    rows?: { id?: string; title?: string; tasks?: Partial<StripTask>[] }[]
    tasks?: Partial<StripTask>[]
  }
  let rows: StripRow[] = []
  if (obj?.rows && Array.isArray(obj.rows)) {
    rows = obj.rows.map((r) => ({ id: r.id ?? nanoid(), title: r.title, tasks: normalizeTasks(r.tasks) }))
  } else if (obj?.tasks && Array.isArray(obj.tasks)) {
    // миграция: прежний одиночный ряд
    rows = [{ id: nanoid(), tasks: normalizeTasks(obj.tasks) }]
  }
  if (rows.length === 0) rows = [{ id: nanoid(), tasks: [] }]
  return rows
}

function loadLocal(): StripRow[] {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (raw) return rowsFrom(JSON.parse(raw))
  } catch {
    /* ignore */
  }
  return [{ id: nanoid(), tasks: [] }]
}

// --- remote sync (строка boards `strip_<boardId>`, data = {rows}) ---
let pushTimer: ReturnType<typeof setTimeout> | undefined
let suppressPush = false
let lastSerialized = ''
let channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null
let currentRowId = 'strip_default'

function pushRemote(rows: StripRow[]) {
  const serialized = JSON.stringify({ rows })
  localStorage.setItem(LS_KEY, serialized)
  lastSerialized = serialized
  if (!supabase || suppressPush) return
  clearTimeout(pushTimer)
  pushTimer = setTimeout(() => {
    supabase!
      .from('boards')
      .upsert({ id: currentRowId, data: { rows }, updated_at: new Date().toISOString() })
      .then(({ error }) => {
        if (error) console.error('[strip] push failed', error.message)
      })
  }, 400)
}

interface StripState {
  rows: StripRow[]
  syncStatus: SyncStatus
  addRow: () => string
  deleteRow: (rowId: string) => void
  renameRow: (rowId: string, title: string) => void
  setRows: (rows: StripRow[]) => void
  addTask: (rowId: string, title: string) => string
  updateTask: (taskId: string, patch: Partial<Task>) => void
  setColor: (taskId: string, color?: string) => void
  toggleDone: (taskId: string) => void
  deleteTask: (taskId: string) => void
  initSync: () => void
  setForUser: (userId: string) => void
  logoutStrip: () => void
}

export const useStrip = create<StripState>((set, get) => {
  const commit = (rows: StripRow[]) => {
    set({ rows })
    pushRemote(rows)
  }
  const mapTask = (taskId: string, fn: (t: StripTask) => StripTask) =>
    commit(
      get().rows.map((r) => ({
        ...r,
        tasks: r.tasks.map((t) => (t.id === taskId ? fn(t) : t)),
      })),
    )

  const connect = (boardId: string) => {
    const rowId = 'strip_' + boardId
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

      const applyRemote = (rows: StripRow[]) => {
        const serialized = JSON.stringify({ rows })
        if (serialized === lastSerialized) return
        suppressPush = true
        lastSerialized = serialized
        localStorage.setItem(LS_KEY, serialized)
        set({ rows })
        suppressPush = false
      }

      supabase
        .from('boards')
        .select('data')
        .eq('id', rowId)
        .maybeSingle()
        .then(({ data, error }) => {
          if (error) {
            console.error('[strip] load failed', error.message)
            set({ syncStatus: 'error' })
            return
          }
          const d = data?.data as { rows?: unknown[]; tasks?: unknown[] } | undefined
          if (d && (d.rows || d.tasks)) applyRemote(rowsFrom(d))
          else if (get().rows.some((r) => r.tasks.length)) pushRemote(get().rows)
          else set({ syncStatus: 'synced' })
        })

      channel = supabase
        .channel('strip-' + boardId)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'boards', filter: `id=eq.${rowId}` },
          (payload) => {
            const d = (payload.new as { data?: unknown })?.data
            if (d) applyRemote(rowsFrom(d))
          },
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') set({ syncStatus: 'synced' })
          else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') set({ syncStatus: 'error' })
        })
    } catch (e) {
      console.error('[strip] connect threw', e)
      set({ syncStatus: 'error' })
    }
  }

  return {
    rows: loadLocal(),
    syncStatus: supabase ? 'connecting' : 'local',

    addRow: () => {
      const id = nanoid()
      commit([...get().rows, { id, tasks: [] }])
      return id
    },

    deleteRow: (rowId) => {
      const next = get().rows.filter((r) => r.id !== rowId)
      commit(next.length ? next : [{ id: nanoid(), tasks: [] }])
    },

    renameRow: (rowId, title) =>
      commit(
        get().rows.map((r) => (r.id === rowId ? { ...r, title: title.trim() || undefined } : r)),
      ),

    setRows: (rows) => commit(rows),

    addTask: (rowId, title) => {
      const id = nanoid()
      commit(
        get().rows.map((r) =>
          r.id === rowId
            ? { ...r, tasks: [...r.tasks, { id, title: title.trim() || 'Новая задача' }] }
            : r,
        ),
      )
      return id
    },

    updateTask: (taskId, patch) => mapTask(taskId, (t) => ({ ...t, ...patch })),

    setColor: (taskId, color) => mapTask(taskId, (t) => ({ ...t, color: color || undefined })),

    // Готово → в самый правый край ряда; снято → в конец активной зоны (перед готовыми).
    toggleDone: (taskId) =>
      commit(
        get().rows.map((r) => {
          const target = r.tasks.find((t) => t.id === taskId)
          if (!target) return r
          const nowDone = !target.done
          // при выполнении убираем подсветку (свечение)
          const updated = nowDone
            ? { ...target, done: true, color: undefined }
            : { ...target, done: false }
          const rest = r.tasks.filter((t) => t.id !== taskId)
          if (nowDone) return { ...r, tasks: [...rest, updated] }
          const firstDone = rest.findIndex((t) => t.done)
          const idx = firstDone === -1 ? rest.length : firstDone
          const next = [...rest]
          next.splice(idx, 0, updated)
          return { ...r, tasks: next }
        }),
      ),

    deleteTask: (taskId) =>
      commit(
        get().rows.map((r) => ({ ...r, tasks: r.tasks.filter((t) => t.id !== taskId) })),
      ),

    initSync: () => connect(boardIdFromAuth()),
    setForUser: (userId) => connect('u_' + userId),
    logoutStrip: () => connect('default'),
  }
})
