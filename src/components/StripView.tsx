import { useEffect, useState } from 'react'
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useStrip, type StripRow } from '../lib/useStrip'
import { TaskDetail } from './TaskDetail'
import { CheckIcon, ChevronIcon, PenIcon, PlusIcon } from './icons'

const HILITE = '#5b9dff' // единственный цвет подсветки (4-й из прежней палитры)

function StripCard({
  id,
  onEdit,
  autoEdit,
}: {
  id: string
  onEdit: (id: string) => void
  autoEdit?: boolean
}) {
  const task = useStrip((s) => {
    for (const r of s.rows) {
      const t = r.tasks.find((x) => x.id === id)
      if (t) return t
    }
    return undefined
  })
  const toggleDone = useStrip((s) => s.toggleDone)
  const deleteTask = useStrip((s) => s.deleteTask)
  const updateTask = useStrip((s) => s.updateTask)
  const setColor = useStrip((s) => s.setColor)

  const [expanded, setExpanded] = useState(false)
  const [desc, setDesc] = useState(task?.description ?? '')
  const [note, setNote] = useState(task?.note ?? '')
  const [editingTitle, setEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState('')

  // подхватываем внешние правки (синк / окно редактирования)
  useEffect(() => setDesc(task?.description ?? ''), [task?.description])
  useEffect(() => setNote(task?.note ?? ''), [task?.note])

  // новый квадрат из «+» — сразу вводим название
  useEffect(() => {
    if (autoEdit) {
      setTitleDraft('')
      setEditingTitle(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!task) return null

  const startTitleEdit = () => {
    setTitleDraft(task.title || '')
    setEditingTitle(true)
  }
  const saveTitle = () => {
    updateTask(task.id, { title: titleDraft.trim() || 'Без названия' })
    setEditingTitle(false)
  }

  const hasNote = !!task.note?.trim()
  const hasDesc = !!task.description?.trim()
  const images = task.images ?? []
  const files = task.files ?? []

  const saveDesc = () => {
    if (desc !== (task.description ?? '')) updateTask(task.id, { description: desc.trim() || undefined })
  }
  const saveNote = () => {
    if (note !== (task.note ?? '')) updateTask(task.id, { note: note.trim() || undefined })
  }

  return (
    <div
      className={`strip-card${task.done ? ' strip-card--done' : ''}${expanded ? ' strip-card--expanded' : ''}${task.color ? ' strip-card--hl' : ''}`}
      style={task.color ? ({ ['--hl']: task.color } as React.CSSProperties) : undefined}
    >
      <div className="strip-card__top">
        <button
          className={`strip-card__expand${expanded ? ' strip-card__expand--open' : ''}`}
          title={expanded ? 'Свернуть' : 'Развернуть'}
          onClick={() => setExpanded((v) => !v)}
        >
          <ChevronIcon size={13} />
        </button>
        <div className="strip-card__actions">
          <button
            className={`strip-card__act strip-card__swatch${task.color ? ' strip-card__swatch--on' : ''}`}
            title={task.color ? 'Убрать подсветку' : 'Подсветить'}
            style={task.color ? { color: task.color } : undefined}
            onClick={() => setColor(task.id, task.color ? undefined : HILITE)}
          >
            ●
          </button>
          <button className="strip-card__act" title="Фото и файлы" onClick={() => onEdit(task.id)}>
            <PenIcon size={14} />
          </button>
          <button
            className="strip-card__act strip-card__del"
            title="Удалить"
            onClick={() => deleteTask(task.id)}
          >
            ✕
          </button>
        </div>
      </div>

      {editingTitle ? (
        <input
          className="strip-card__title-edit"
          autoFocus
          value={titleDraft}
          placeholder="Название задачи"
          onChange={(e) => setTitleDraft(e.target.value)}
          onBlur={saveTitle}
          onKeyDown={(e) => {
            if (e.key === 'Enter') saveTitle()
            if (e.key === 'Escape') setEditingTitle(false)
          }}
        />
      ) : (
        <div
          className="strip-card__title"
          title="Клик — развернуть, двойной клик — переименовать"
          onClick={() => setExpanded((v) => !v)}
          onDoubleClick={startTitleEdit}
        >
          {task.title || 'Без названия'}
        </div>
      )}

      {expanded ? (
        <div className="strip-card__edit">
          <input
            className="strip-card__desc"
            placeholder="Короткое описание…"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            onBlur={saveDesc}
          />
          <textarea
            className="strip-card__note"
            placeholder="Комментарий…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={saveNote}
          />
          {(images.length > 0 || files.length > 0) && (
            <div className="strip-card__meta">
              {images.length > 0 && <span title="Фото">🖼 {images.length}</span>}
              {files.length > 0 && <span title="Файлы">📎 {files.length}</span>}
            </div>
          )}
        </div>
      ) : (
        (hasNote || hasDesc || images.length > 0 || files.length > 0) && (
          <div className="strip-card__meta">
            {(hasNote || hasDesc) && <span title="Есть описание/комментарий">✎</span>}
            {images.length > 0 && <span title="Фото">🖼 {images.length}</span>}
            {files.length > 0 && <span title="Файлы">📎 {files.length}</span>}
          </div>
        )
      )}

      <button
        className={`strip-card__done${task.done ? ' strip-card__done--on' : ''}`}
        title={task.done ? 'Вернуть в работу' : 'Отметить выполненной'}
        onClick={() => toggleDone(task.id)}
      >
        <CheckIcon size={13} />
      </button>
    </div>
  )
}

function Lane({
  row,
  index,
  onEdit,
}: {
  row: StripRow
  index: number
  onEdit: (id: string) => void
}) {
  const addTask = useStrip((s) => s.addTask)
  const deleteRow = useStrip((s) => s.deleteRow)
  const renameRow = useStrip((s) => s.renameRow)
  const [justAdded, setJustAdded] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState('')

  const add = () => setJustAdded(addTask(row.id, ''))

  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: row.id,
  })
  const sortStyle = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : undefined,
  }

  const defaultName = `Ряд ${index + 1}`
  const displayName = row.title?.trim() || defaultName

  const submit = () => {
    addTask(row.id, draft.trim() || 'Новая задача')
    setDraft('')
  }

  const startRename = () => {
    setTitleDraft(row.title?.trim() || '')
    setEditingTitle(true)
  }
  const saveTitle = () => {
    renameRow(row.id, titleDraft)
    setEditingTitle(false)
  }

  return (
    <div className="strip-row" ref={setNodeRef} style={sortStyle}>
      <div className="strip-row__head">
        <span className="strip-row__grip" {...attributes} {...listeners} title="Перетащить ряд">
          ⠿
        </span>
        {editingTitle ? (
          <input
            className="strip-row__title-edit"
            autoFocus
            value={titleDraft}
            placeholder={defaultName}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') saveTitle()
              if (e.key === 'Escape') setEditingTitle(false)
            }}
          />
        ) : (
          <span
            className="strip-row__num"
            title="Двойной клик — переименовать ряд"
            onDoubleClick={startRename}
          >
            {displayName}
          </span>
        )}
        <button
          className="strip-row__del"
          title="Удалить ряд"
          onClick={() => {
            if (confirm(`Удалить «${displayName}» со всеми карточками?`)) deleteRow(row.id)
          }}
        >
          ✕
        </button>
      </div>

      <div className="strip__lane">
        {row.tasks.map((t) => (
          <StripCard key={t.id} id={t.id} onEdit={onEdit} autoEdit={t.id === justAdded} />
        ))}

        <button className="strip-card__plus" title="Добавить задачу" onClick={add}>
          <PlusIcon size={20} />
        </button>
      </div>
    </div>
  )
}

export function StripView() {
  const rows = useStrip((s) => s.rows)
  const addRow = useStrip((s) => s.addRow)
  const setRows = useStrip((s) => s.setRows)
  const updateTask = useStrip((s) => s.updateTask)

  const [editId, setEditId] = useState<string | null>(null)
  const editing = rows.flatMap((r) => r.tasks).find((t) => t.id === editId) || null

  const [zoom, setZoom] = useState<number>(() => {
    const v = parseFloat(localStorage.getItem('kanban-strip-zoom') || '')
    return v >= 0.5 && v <= 1.4 ? v : 1
  })
  const changeZoom = (z: number) => {
    const c = Math.min(1.4, Math.max(0.5, Math.round(z * 10) / 10))
    setZoom(c)
    localStorage.setItem('kanban-strip-zoom', String(c))
  }

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e
    if (!over || active.id === over.id) return
    const from = rows.findIndex((r) => r.id === active.id)
    const to = rows.findIndex((r) => r.id === over.id)
    if (from === -1 || to === -1) return
    setRows(arrayMove(rows, from, to))
  }

  return (
    <div className="strip" style={{ ['--strip-zoom']: zoom } as React.CSSProperties}>
      <div className="strip__toolbar">
        <span className="strip__toolbar-label">Масштаб</span>
        <button className="strip__zoom-btn" title="Мельче" onClick={() => changeZoom(zoom - 0.1)}>
          −
        </button>
        <span className="strip__zoom-val">{Math.round(zoom * 100)}%</span>
        <button className="strip__zoom-btn" title="Крупнее" onClick={() => changeZoom(zoom + 0.1)}>
          +
        </button>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={rows.map((r) => r.id)} strategy={verticalListSortingStrategy}>
          {rows.map((row, i) => (
            <Lane key={row.id} row={row} index={i} onEdit={setEditId} />
          ))}
        </SortableContext>
      </DndContext>

      <button className="strip__add-row" onClick={addRow}>
        <PlusIcon size={16} /> Добавить ряд
      </button>

      {editing && (
        <TaskDetail
          key={editing.id}
          task={editing}
          onUpdate={(patch) => updateTask(editing.id, patch)}
          onClose={() => setEditId(null)}
        />
      )}
    </div>
  )
}
