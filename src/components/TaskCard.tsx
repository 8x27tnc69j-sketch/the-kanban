import { useEffect, useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Task } from '../types'
import { useBoard } from '../lib/store'
import { useSettings } from '../lib/useSettings'
import { notifyTaskDone } from '../lib/notify'
import { CheckIcon, ChevronIcon, PenIcon } from './icons'
import { TaskDetail } from './TaskDetail'

export function TaskCard({ columnId, task }: { columnId: string; task: Task }) {
  const deleteTask = useBoard((s) => s.deleteTask)
  const completeTask = useBoard((s) => s.completeTask)
  const updateTask = useBoard((s) => s.updateTask)

  const [expanded, setExpanded] = useState(false)
  const [editing, setEditing] = useState(false)
  const [note, setNote] = useState(task.note ?? '')
  const [editingTitle, setEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState(task.title)
  const [viewer, setViewer] = useState<number | null>(null)

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
  })
  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  }
  const stop = (e: React.PointerEvent | React.MouseEvent) => e.stopPropagation()

  // Подхватываем внешние правки заметки (например, из окна редактирования).
  useEffect(() => {
    setNote(task.note ?? '')
  }, [task.note])

  const images = task.images ?? []
  const files = task.files ?? []
  const hasNote = !!task.note?.trim()

  const complete = () => {
    const column = useBoard.getState().columns.find((c) => c.id === columnId)
    completeTask(columnId, task.id)
    if (column?.notify) {
      const { senderName, recipients } = useSettings.getState()
      notifyTaskDone(senderName, task.title, recipients)
    }
  }

  const saveNote = () => {
    if (note !== (task.note ?? '')) updateTask(columnId, task.id, { note })
  }
  const saveTitle = () => {
    const t = titleDraft.trim()
    if (t && t !== task.title) updateTask(columnId, task.id, { title: t })
    else setTitleDraft(task.title)
    setEditingTitle(false)
  }
  const onUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files ?? [])
    if (!list.length) return
    Promise.all(
      list.map(
        (f) =>
          new Promise<string>((res) => {
            const r = new FileReader()
            r.onload = () => res(String(r.result))
            r.readAsDataURL(f)
          }),
      ),
    ).then((urls) => updateTask(columnId, task.id, { images: [...images, ...urls] }))
    e.target.value = ''
  }
  const removeImage = (i: number) =>
    updateTask(columnId, task.id, { images: images.filter((_, j) => j !== i) })
  const removeFile = (i: number) =>
    updateTask(columnId, task.id, { files: files.filter((_, j) => j !== i) })

  return (
    <div ref={setNodeRef} style={style} className="card" {...attributes} {...listeners}>
      <div className="card__row">
        <button className="card__check" title="Отметить выполненной" onPointerDown={stop} onClick={complete}>
          <CheckIcon size={12} className="card__check-mark" />
        </button>

        <div className="card__body" onClick={() => setExpanded((v) => !v)}>
          {editingTitle ? (
            <input
              className="card__title-edit"
              autoFocus
              value={titleDraft}
              onPointerDown={stop}
              onClick={stop}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={saveTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveTitle()
                if (e.key === 'Escape') {
                  setTitleDraft(task.title)
                  setEditingTitle(false)
                }
              }}
            />
          ) : (
            <div
              className="card__title"
              onDoubleClick={(e) => {
                e.stopPropagation()
                setTitleDraft(task.title)
                setEditingTitle(true)
              }}
            >
              {task.title}
            </div>
          )}
          {!expanded && (hasNote || images.length > 0 || files.length > 0) && (
            <div className="card__meta">
              {hasNote && <span title="Есть комментарий">✎</span>}
              {images.length > 0 && <span title="Фото">🖼 {images.length}</span>}
              {files.length > 0 && <span title="Файлы">📎 {files.length}</span>}
            </div>
          )}
        </div>

        <button
          className="card__edit-btn"
          title="Редактировать в окне"
          onPointerDown={stop}
          onClick={() => setEditing(true)}
        >
          <PenIcon size={14} />
        </button>
        <button
          className={`card__expand${expanded ? ' card__expand--open' : ''}`}
          title={expanded ? 'Свернуть' : 'Развернуть'}
          onPointerDown={stop}
          onClick={() => setExpanded((v) => !v)}
        >
          <ChevronIcon size={14} />
        </button>
        <button className="card__delete" title="Удалить" onPointerDown={stop} onClick={() => deleteTask(columnId, task.id)}>
          ✕
        </button>
      </div>

      {expanded && (
        <div className="card__detail" onPointerDown={stop}>
          <textarea
            className="card__note"
            value={note}
            placeholder="Комментарий…"
            onChange={(e) => setNote(e.target.value)}
            onBlur={saveNote}
          />

          {images.length > 0 && (
            <div className="card__thumbs">
              {images.map((src, i) => (
                <div className="card__thumb" key={i}>
                  <img src={src} alt="" onClick={() => setViewer(i)} />
                  <button className="card__thumb-del" title="Удалить" onClick={() => removeImage(i)}>
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          {files.length > 0 && (
            <div className="card__files">
              {files.map((f, i) => (
                <div className="card__file" key={i}>
                  <a className="card__file-link" href={f.url} target="_blank" rel="noreferrer">
                    📄 {f.name}
                  </a>
                  <button className="card__file-del" title="Удалить" onClick={() => removeFile(i)}>
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          <label className="card__addphoto" title="Добавить фото">
            + Фото
            <input type="file" accept="image/*" multiple hidden onChange={onUpload} />
          </label>
        </div>
      )}

      {viewer !== null && images[viewer] && (
        <div className="td-viewer" onClick={() => setViewer(null)}>
          <img src={images[viewer]} alt="" onClick={(e) => e.stopPropagation()} />
          <div className="td-viewer__count">
            {viewer + 1} / {images.length}
          </div>
        </div>
      )}

      {editing && (
        <TaskDetail
          task={task}
          onUpdate={(patch) => updateTask(columnId, task.id, patch)}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  )
}
