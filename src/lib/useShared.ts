import { create } from 'zustand'
import { nanoid } from 'nanoid'
import type { SharedData, SharedTask, Member, TaskQuestion } from '../types'
import { supabase } from './supabase'

const rowId = (shareId: string) => 's_' + shareId

// Плумбинг на каждый общий проект отдельно.
const channels: Record<string, ReturnType<NonNullable<typeof supabase>['channel']>> = {}
const pushTimers: Record<string, ReturnType<typeof setTimeout>> = {}
const lastSerialized: Record<string, string> = {}
const suppress: Record<string, boolean> = {}

function push(shareId: string, data: SharedData) {
  lastSerialized[shareId] = JSON.stringify(data)
  if (!supabase || suppress[shareId]) return
  clearTimeout(pushTimers[shareId])
  pushTimers[shareId] = setTimeout(() => {
    supabase!
      .from('boards')
      .upsert({ id: rowId(shareId), data, updated_at: new Date().toISOString() })
      .then(({ error }) => {
        if (error) console.error('[shared] push failed', error.message)
      })
  }, 400)
}

interface SharedState {
  shared: Record<string, SharedData>
  subscribe: (shareId: string) => void
  makePublic: (column: SharedData['column'], owner: Member) => Promise<string | null>
  join: (shareId: string, me: Member) => Promise<boolean>
  addTask: (shareId: string, title: string, author: string) => void
  completeTask: (shareId: string, taskId: string) => void
  restoreTask: (shareId: string, taskId: string) => void
  deleteTask: (shareId: string, taskId: string) => void
  deleteDoneTask: (shareId: string, taskId: string) => void
  updateTask: (shareId: string, taskId: string, patch: Partial<SharedTask>) => void
  addQuestion: (shareId: string, taskId: string, q: TaskQuestion) => void
  answerQuestion: (shareId: string, taskId: string, questionId: string, answer: string) => void
  renameColumn: (shareId: string, title: string) => void
  setThumb: (shareId: string, thumb: string) => void
}

export const useShared = create<SharedState>((set, get) => {
  const setData = (shareId: string, data: SharedData) =>
    set({ shared: { ...get().shared, [shareId]: data } })

  const applyRemote = (shareId: string, data: SharedData) => {
    const serialized = JSON.stringify(data)
    if (serialized === lastSerialized[shareId]) return
    suppress[shareId] = true
    lastSerialized[shareId] = serialized
    setData(shareId, data)
    suppress[shareId] = false
  }

  const mapCol = (shareId: string, fn: (c: SharedData['column']) => SharedData['column']) => {
    const cur = get().shared[shareId]
    if (!cur) return
    const next = { ...cur, column: fn(cur.column) }
    setData(shareId, next)
    push(shareId, next)
  }

  const doSubscribe = (shareId: string) => {
    if (!supabase || channels[shareId]) return
    channels[shareId] = supabase
      .channel('shared-' + shareId)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'boards', filter: `id=eq.${rowId(shareId)}` },
        (payload) => {
          const d = (payload.new as { data?: SharedData })?.data
          if (d?.column) applyRemote(shareId, d)
        },
      )
      .subscribe()
  }

  return {
    shared: {},

    subscribe: (shareId) => {
      if (!supabase) return
      doSubscribe(shareId)
      supabase
        .from('boards')
        .select('data')
        .eq('id', rowId(shareId))
        .maybeSingle()
        .then(({ data }) => {
          const d = data?.data as SharedData | undefined
          if (d?.column) applyRemote(shareId, d)
        })
    },

    makePublic: async (column, owner) => {
      if (!supabase) return null
      const shareId = nanoid(10)
      const tag = (arr: SharedTask[] | undefined): SharedTask[] =>
        (arr ?? []).map((t) => ({ ...t, author: t.author || owner.id }))
      const data: SharedData = {
        column: {
          title: column.title,
          tasks: tag(column.tasks),
          done: tag(column.done),
          whiteboardThumb: column.whiteboardThumb,
        },
        ownerId: owner.id,
        members: [owner],
      }
      const { error } = await supabase
        .from('boards')
        .upsert({ id: rowId(shareId), data, updated_at: new Date().toISOString() })
      if (error) {
        console.error('[shared] create failed', error.message)
        return null
      }
      lastSerialized[shareId] = JSON.stringify(data)
      setData(shareId, data)
      doSubscribe(shareId)
      return shareId
    },

    join: async (shareId, me) => {
      if (!supabase) return false
      const { data } = await supabase
        .from('boards')
        .select('data')
        .eq('id', rowId(shareId))
        .maybeSingle()
      const d = data?.data as SharedData | undefined
      if (!d?.column) return false
      if (!d.members.some((m) => m.id === me.id)) {
        d.members = [...d.members, me]
        await supabase
          .from('boards')
          .upsert({ id: rowId(shareId), data: d, updated_at: new Date().toISOString() })
      }
      lastSerialized[shareId] = JSON.stringify(d)
      setData(shareId, d)
      doSubscribe(shareId)
      return true
    },

    addTask: (shareId, title, author) =>
      mapCol(shareId, (c) => ({ ...c, tasks: [...c.tasks, { id: nanoid(), title, author }] })),

    completeTask: (shareId, taskId) =>
      mapCol(shareId, (c) => {
        const t = c.tasks.find((x) => x.id === taskId)
        if (!t) return c
        return { ...c, tasks: c.tasks.filter((x) => x.id !== taskId), done: [t, ...c.done] }
      }),

    restoreTask: (shareId, taskId) =>
      mapCol(shareId, (c) => {
        const t = c.done.find((x) => x.id === taskId)
        if (!t) return c
        return { ...c, done: c.done.filter((x) => x.id !== taskId), tasks: [...c.tasks, t] }
      }),

    deleteTask: (shareId, taskId) =>
      mapCol(shareId, (c) => ({ ...c, tasks: c.tasks.filter((x) => x.id !== taskId) })),

    deleteDoneTask: (shareId, taskId) =>
      mapCol(shareId, (c) => ({ ...c, done: c.done.filter((x) => x.id !== taskId) })),

    updateTask: (shareId, taskId, patch) =>
      mapCol(shareId, (c) => ({
        ...c,
        tasks: c.tasks.map((x) => (x.id === taskId ? { ...x, ...patch } : x)),
      })),

    addQuestion: (shareId, taskId, q) =>
      mapCol(shareId, (c) => ({
        ...c,
        tasks: c.tasks.map((x) =>
          x.id === taskId ? { ...x, questions: [...(x.questions ?? []), q] } : x,
        ),
      })),

    answerQuestion: (shareId, taskId, questionId, answer) =>
      mapCol(shareId, (c) => ({
        ...c,
        tasks: c.tasks.map((x) =>
          x.id === taskId
            ? {
                ...x,
                questions: (x.questions ?? []).map((q) =>
                  q.id === questionId ? { ...q, answer, answeredAt: Date.now() } : q,
                ),
              }
            : x,
        ),
      })),

    renameColumn: (shareId, title) => mapCol(shareId, (c) => ({ ...c, title })),

    setThumb: (shareId, thumb) =>
      mapCol(shareId, (c) => (c.whiteboardThumb === thumb ? c : { ...c, whiteboardThumb: thumb })),
  }
})
