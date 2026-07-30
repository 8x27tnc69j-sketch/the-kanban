import { useCallback } from 'react'
import { Tldraw, getSnapshot, loadSnapshot, type Editor } from 'tldraw'
import 'tldraw/tldraw.css'
import { supabase } from '../lib/supabase'
import { useBoard } from '../lib/store'
import { useShared } from '../lib/useShared'
import { useTheme } from '../lib/useTheme'

const lsKey = (key: string) => `kanban-wb-${key}`

/** Генерирует SVG-миниатюру текущего содержимого как data-URL (или '' если пусто). */
async function makeThumb(editor: Editor): Promise<string> {
  try {
    const ids = Array.from(editor.getCurrentPageShapeIds())
    if (ids.length === 0) return ''
    // darkMode:false → тёмные штрихи, читаемые на белом фоне превью
    const result = await editor.getSvgString(ids, {
      padding: 16,
      background: false,
      darkMode: false,
      scale: 0.4,
    })
    if (!result?.svg) return ''
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(result.svg)
  } catch {
    return ''
  }
}

/** wbKey — ключ строки whiteboards. shareId задан → это общий проект (превью в общую строку). */
export function Whiteboard({ wbKey, shareId }: { wbKey: string; shareId?: string }) {
  const isDark = useTheme((s) => s.isDark)

  const handleMount = useCallback(
    (editor: Editor) => {
      const store = editor.store
      let saveTimer: ReturnType<typeof setTimeout> | undefined
      // Защита от «эха»: своё же сохранение прилетает обратно по realtime и
      // loadSnapshot сбрасывал бы холст прямо во время рисования.
      let lastWriteAt = 0
      let lastSerialized = ''

      editor.user.updateUserPreferences({ colorScheme: isDark ? 'dark' : 'light' })

      const applyRemote = (snapshot: unknown) => {
        const serialized = JSON.stringify(snapshot)
        if (serialized === lastSerialized) return // ничего не изменилось / наше же эхо
        lastSerialized = serialized
        loadSnapshot(store, { document: snapshot as any })
      }

      const loadDocument = async () => {
        try {
          if (supabase) {
            const { data } = await supabase
              .from('whiteboards')
              .select('snapshot')
              .eq('column_id', wbKey)
              .maybeSingle()
            if (data?.snapshot) applyRemote(data.snapshot)
          } else {
            const raw = localStorage.getItem(lsKey(wbKey))
            if (raw) {
              lastSerialized = raw
              loadSnapshot(store, { document: JSON.parse(raw) })
            }
          }
        } catch (err) {
          console.error('[whiteboard] load failed', err)
        }
      }

      const save = async () => {
        const { document } = getSnapshot(store)
        lastSerialized = JSON.stringify(document)
        lastWriteAt = Date.now()
        if (supabase) {
          supabase
            .from('whiteboards')
            .upsert({ column_id: wbKey, snapshot: document, updated_at: new Date().toISOString() })
            .then(({ error }) => {
              if (error) console.error('[whiteboard] save failed', error.message)
            })
        } else {
          localStorage.setItem(lsKey(wbKey), lastSerialized)
        }
        const thumb = await makeThumb(editor)
        if (shareId) useShared.getState().setThumb(shareId, thumb)
        else useBoard.getState().setWhiteboardThumb(wbKey, thumb)
      }

      loadDocument()

      const unlisten = store.listen(
        () => {
          clearTimeout(saveTimer)
          saveTimer = setTimeout(save, 600)
        },
        { source: 'user', scope: 'document' },
      )

      let channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null
      if (supabase) {
        channel = supabase
          .channel(`wb-${wbKey}`)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'whiteboards', filter: `column_id=eq.${wbKey}` },
            (payload) => {
              // Пока активно рисуем/только что сохранили — не трогаем холст (это наше эхо).
              if (Date.now() - lastWriteAt < 2500) return
              const snapshot = (payload.new as { snapshot?: unknown })?.snapshot
              if (snapshot) applyRemote(snapshot)
            },
          )
          .subscribe()
      }

      return () => {
        clearTimeout(saveTimer)
        unlisten()
        if (channel) supabase!.removeChannel(channel)
      }
    },
    [wbKey, shareId, isDark],
  )

  return <Tldraw onMount={handleMount} />
}
