import { create } from 'zustand'
import { nanoid } from 'nanoid'
import type { BoardData, Column, Task, SyncStatus } from '../types'
import { supabase } from './supabase'

const LS_KEY = 'kanban-board-v1'
const AUTH_KEY = 'kanban-auth'

/** Какую доску грузить: личную `u_<tgid>` если вошёл, иначе общую `default`. */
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

/** Гарантирует, что у каждой колонки есть массив done (миграция старых данных). */
function normalize(cols: Partial<Column>[] | undefined): Column[] {
  return (cols ?? []).map((c) => ({
    id: c.id ?? nanoid(),
    title: c.title ?? 'Без названия',
    tasks: c.tasks ?? [],
    done: c.done ?? [],
    whiteboardThumb: c.whiteboardThumb,
    notify: c.notify,
    sharedId: c.sharedId,
    hypotheses: c.hypotheses,
  }))
}

function seed(): Column[] {
  return [
    { id: nanoid(), title: 'Проект 1', tasks: [], done: [] },
    { id: nanoid(), title: 'Проект 2', tasks: [], done: [] },
  ]
}

function loadLocal(): Column[] {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as BoardData
      if (parsed?.columns?.length) return normalize(parsed.columns)
    }
  } catch {
    /* ignore corrupt cache */
  }
  return seed()
}

// --- remote sync plumbing -------------------------------------------------

let pushTimer: ReturnType<typeof setTimeout> | undefined
let suppressPush = false
let lastSerialized = ''
let channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null
let currentBoardId = 'default'

function pushRemote(columns: Column[]) {
  const serialized = JSON.stringify({ columns })
  localStorage.setItem(LS_KEY, serialized)
  lastSerialized = serialized
  if (!supabase || suppressPush) return
  clearTimeout(pushTimer)
  pushTimer = setTimeout(() => {
    supabase!
      .from('boards')
      .upsert({ id: currentBoardId, data: { columns }, updated_at: new Date().toISOString() })
      .then(({ error }) => {
        if (error) console.error('[sync] push failed', error.message)
      })
  }, 400)
}

// --- store ----------------------------------------------------------------

interface BoardState {
  columns: Column[]
  syncStatus: SyncStatus
  addColumn: (title: string) => void
  renameColumn: (id: string, title: string) => void
  deleteColumn: (id: string) => void
  toggleColumnNotify: (id: string) => void
  makeColumnShared: (id: string, sharedId: string, title: string) => void
  addSharedColumn: (sharedId: string, title: string) => void
  addTask: (columnId: string, title: string) => void
  updateTask: (columnId: string, taskId: string, patch: Partial<Task>) => void
  deleteTask: (columnId: string, taskId: string) => void
  completeTask: (columnId: string, taskId: string) => void
  restoreTask: (columnId: string, taskId: string) => void
  deleteDoneTask: (columnId: string, taskId: string) => void
  setColumns: (columns: Column[]) => void
  setWhiteboardThumb: (columnId: string, thumb: string) => void
  setHypotheses: (id: string, text: string) => void
  initSync: () => void
  setBoardForUser: (userId: string) => void
  logoutBoard: () => void
}

export const useBoard = create<BoardState>((set, get) => {
  const commit = (columns: Column[]) => {
    set({ columns })
    pushRemote(columns)
  }
  const mapCol = (id: string, fn: (c: Column) => Column) =>
    commit(get().columns.map((c) => (c.id === id ? fn(c) : c)))

  /** Подключиться к доске boardId: отписаться от старой, загрузить новую, подписаться. */
  const connectBoard = (boardId: string) => {
    if (!supabase) return
    if (boardId === currentBoardId && channel) return // уже на этой доске
    try {
      if (channel) {
        supabase.removeChannel(channel)
        channel = null
      }
      currentBoardId = boardId
      lastSerialized = '' // чтобы данные новой доски точно применились
      set({ syncStatus: 'connecting' })

      const applyRemote = (cols: Partial<Column>[]) => {
        const columns = normalize(cols)
        const serialized = JSON.stringify({ columns })
        if (serialized === lastSerialized) return
        suppressPush = true
        lastSerialized = serialized
        localStorage.setItem(LS_KEY, serialized)
        set({ columns })
        suppressPush = false
      }

      supabase
        .from('boards')
        .select('data')
        .eq('id', boardId)
        .maybeSingle()
        .then(({ data, error }) => {
          if (error) {
            console.error('[sync] load failed', error.message)
            set({ syncStatus: 'error' })
            return
          }
          if (data?.data?.columns) applyRemote(data.data.columns)
          else pushRemote(get().columns) // новая пустая доска — переносим текущие колонки
        })

      channel = supabase
        .channel('board-' + boardId)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'boards', filter: `id=eq.${boardId}` },
          (payload) => {
            const next = (payload.new as { data?: BoardData })?.data
            if (next?.columns) applyRemote(next.columns)
          },
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') set({ syncStatus: 'synced' })
          else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') set({ syncStatus: 'error' })
        })
    } catch (e) {
      console.error('[sync] connectBoard threw', e)
      set({ syncStatus: 'error' })
    }
  }

  return {
    columns: loadLocal(),
    syncStatus: supabase ? 'connecting' : 'local',

    addColumn: (title) =>
      commit([
        ...get().columns,
        { id: nanoid(), title: title.trim() || 'Без названия', tasks: [], done: [] },
      ]),

    renameColumn: (id, title) => mapCol(id, (c) => ({ ...c, title })),

    deleteColumn: (id) => commit(get().columns.filter((c) => c.id !== id)),

    toggleColumnNotify: (id) => mapCol(id, (c) => ({ ...c, notify: !c.notify })),

    setHypotheses: (id, text) => mapCol(id, (c) => ({ ...c, hypotheses: text })),

    // Колонка превращается в «ссылку» на общий проект: данные уезжают в общую строку.
    makeColumnShared: (id, sharedId, title) =>
      mapCol(id, () => ({ id, title, sharedId, tasks: [], done: [] })),

    // Добавить «ссылку» на чужой общий проект (заход по инвайту), если её ещё нет.
    addSharedColumn: (sharedId, title) => {
      if (get().columns.some((c) => c.sharedId === sharedId)) return
      commit([...get().columns, { id: nanoid(), title, sharedId, tasks: [], done: [] }])
    },

    addTask: (columnId, title) =>
      mapCol(columnId, (c) => ({ ...c, tasks: [...c.tasks, { id: nanoid(), title }] })),

    updateTask: (columnId, taskId, patch) =>
      mapCol(columnId, (c) => ({
        ...c,
        tasks: c.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
      })),

    deleteTask: (columnId, taskId) =>
      mapCol(columnId, (c) => ({ ...c, tasks: c.tasks.filter((t) => t.id !== taskId) })),

    completeTask: (columnId, taskId) =>
      mapCol(columnId, (c) => {
        const task = c.tasks.find((t) => t.id === taskId)
        if (!task) return c
        return {
          ...c,
          tasks: c.tasks.filter((t) => t.id !== taskId),
          done: [task, ...c.done], // новейшее сверху
        }
      }),

    restoreTask: (columnId, taskId) =>
      mapCol(columnId, (c) => {
        const task = c.done.find((t) => t.id === taskId)
        if (!task) return c
        return {
          ...c,
          done: c.done.filter((t) => t.id !== taskId),
          tasks: [...c.tasks, task],
        }
      }),

    deleteDoneTask: (columnId, taskId) =>
      mapCol(columnId, (c) => ({ ...c, done: c.done.filter((t) => t.id !== taskId) })),

    setColumns: (columns) => commit(columns),

    setWhiteboardThumb: (columnId, thumb) => {
      const c = get().columns.find((x) => x.id === columnId)
      if (!c || c.whiteboardThumb === thumb) return // no-op guard against churn
      mapCol(columnId, (col) => ({ ...col, whiteboardThumb: thumb }))
    },

    initSync: () => connectBoard(boardIdFromAuth()),
    setBoardForUser: (userId) => connectBoard('u_' + userId),
    logoutBoard: () => connectBoard('default'),
  }
})
