import { useCallback, useEffect, useRef, useState } from 'react'
import type { Task, Member } from '../types'
import { CheckIcon } from './icons'

export function TaskDetail({
  task,
  onUpdate,
  onClose,
  members,
  onMentions,
  titleEditable = true,
}: {
  task: Task
  onUpdate: (patch: Partial<Task>) => void
  onClose: () => void
  /** Участники общего проекта — включают @-упоминания в комментарии. */
  members?: Member[]
  /** Вызывается при закрытии с id участников, которых явно отметили через @. */
  onMentions?: (memberIds: string[], note: string) => void
  /** Можно ли менять название (для чужих задач в общем проекте — нельзя). */
  titleEditable?: boolean
}) {
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description ?? '')
  const [note, setNote] = useState(task.note ?? '')
  const [viewer, setViewer] = useState<number | null>(null)

  // @-упоминания (только если есть участники)
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const [mention, setMention] = useState<{ at: number; query: string } | null>(null)
  const pending = useRef<string[]>([])

  const images = task.images ?? []
  const files = task.files ?? []
  const canMention = !!members && members.length > 0

  const save = () => {
    const patch: Partial<Task> = {
      description: description.trim() || undefined,
      note: note.trim() || undefined,
    }
    if (titleEditable) patch.title = title.trim() || task.title
    onUpdate(patch)
  }

  // Закрытие (✕ / Escape / клик вне): сохраняем контент, но отметки НЕ шлём.
  const finish = useCallback(() => {
    save()
    onClose()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose, title, description, note])

  // Кнопка-галочка: сохранить и отправить отметки участникам (@).
  const confirmSave = () => {
    save()
    if (onMentions && pending.current.length) {
      onMentions([...new Set(pending.current)], note)
      pending.current = []
    }
    onClose()
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (viewer !== null) setViewer(null)
      else if (mention) setMention(null)
      else finish()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [finish, viewer, mention])

  // Распознаём активный токен «@…» прямо перед курсором.
  const detectMention = (value: string, caret: number) => {
    if (!canMention) return
    const upto = value.slice(0, caret)
    const at = upto.lastIndexOf('@')
    if (at === -1) return setMention(null)
    const before = at === 0 ? ' ' : upto[at - 1]
    const token = upto.slice(at + 1)
    if (/\s/.test(token) || !/[\s(]/.test(before)) return setMention(null)
    setMention({ at, query: token })
  }

  const onNoteChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setNote(e.target.value)
    detectMention(e.target.value, e.target.selectionStart ?? e.target.value.length)
  }

  const pickMention = (m: Member) => {
    if (!mention) return
    const caret = noteRef.current?.selectionStart ?? note.length
    const next = note.slice(0, mention.at) + '@' + m.name + ' ' + note.slice(caret)
    setNote(next)
    pending.current.push(m.id)
    setMention(null)
    // вернуть фокус и курсор после вставленного имени
    requestAnimationFrame(() => {
      const pos = mention.at + m.name.length + 2
      const el = noteRef.current
      if (el) {
        el.focus()
        el.setSelectionRange(pos, pos)
      }
    })
  }

  const mentionMatches =
    mention && members
      ? members.filter((m) => m.name.toLowerCase().includes(mention.query.toLowerCase()))
      : []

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
    ).then((urls) => onUpdate({ images: [...images, ...urls] }))
    e.target.value = ''
  }
  const removeImage = (i: number) => onUpdate({ images: images.filter((_, j) => j !== i) })
  const removeFile = (i: number) => onUpdate({ files: files.filter((_, j) => j !== i) })

  return (
    <div className="td-overlay" onClick={finish} onPointerDown={(e) => e.stopPropagation()}>
      <div className="td" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="td__head">
          {titleEditable ? (
            <input
              className="td__title"
              value={title}
              placeholder="Название задачи"
              autoFocus
              onChange={(e) => setTitle(e.target.value)}
              onBlur={save}
            />
          ) : (
            <div className="td__title td__title--ro" title="Название можно менять только автору">
              {task.title}
            </div>
          )}
          <button
            className="td__save"
            onClick={confirmSave}
            title={canMention ? 'Сохранить и отправить отметки' : 'Сохранить'}
          >
            <CheckIcon size={16} />
          </button>
          <button className="btn btn--ghost" onClick={finish} title="Закрыть">
            ✕
          </button>
        </div>

        <label className="td__label">Описание</label>
        <textarea
          className="td__note"
          style={{ minHeight: 64 }}
          value={description}
          placeholder="Короткое описание…"
          onChange={(e) => setDescription(e.target.value)}
          onBlur={save}
        />

        <label className="td__label">Комментарий{canMention ? ' · @ — отметить участника' : ''}</label>
        <div className="td__note-wrap">
          <textarea
            ref={noteRef}
            className="td__note"
            value={note}
            placeholder={canMention ? 'Комментарий… напиши @, чтобы отметить коллегу' : 'Заметки, детали, ссылки…'}
            onChange={onNoteChange}
            onBlur={save}
          />
          {mention && mentionMatches.length > 0 && (
            <div className="td__mentions">
              {mentionMatches.map((m) => (
                <button
                  key={m.id}
                  className="td__mention-item"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickMention(m)}
                >
                  {m.photo ? (
                    <img src={m.photo} alt="" />
                  ) : (
                    <span className="td__mention-ph">{m.name.slice(0, 1)}</span>
                  )}
                  {m.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="td__gallery-head">
          <label className="td__label" style={{ margin: 0 }}>
            Фото и файлы
          </label>
          <label className="btn btn--ghost td__add-photo">
            + Фото
            <input type="file" accept="image/*" multiple hidden onChange={onUpload} />
          </label>
        </div>

        {images.length === 0 && files.length === 0 && (
          <div className="td__gallery-empty">Пока нет вложений</div>
        )}

        {images.length > 0 && (
          <div className="td__thumbs">
            {images.map((src, i) => (
              <div className="td__thumb" key={i}>
                <img src={src} alt="" onClick={() => setViewer(i)} />
                <button className="td__thumb-del" title="Удалить" onClick={() => removeImage(i)}>
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}

        {files.length > 0 && (
          <div className="td__files">
            {files.map((f, i) => (
              <div className="td__file" key={i}>
                <a className="td__file-link" href={f.url} target="_blank" rel="noreferrer">
                  📄 {f.name}
                </a>
                <button className="td__file-del" title="Удалить" onClick={() => removeFile(i)}>
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {viewer !== null && images[viewer] && (
        <div className="td-viewer" onClick={() => setViewer(null)}>
          <img src={images[viewer]} alt="" onClick={(e) => e.stopPropagation()} />
          <div className="td-viewer__count">
            {viewer + 1} / {images.length}
          </div>
        </div>
      )}
    </div>
  )
}
