import { useEffect, useRef, useState } from 'react'
import type { Doc } from '../lib/useDocs'
import { TrashIcon } from './icons'

export function DocEditor({
  doc,
  onChange,
  onDelete,
  onBack,
}: {
  doc: Doc
  onChange: (patch: Partial<Pick<Doc, 'title' | 'html'>>) => void
  onDelete: () => void
  onBack: () => void
}) {
  const bodyRef = useRef<HTMLDivElement>(null)
  const bodyTimer = useRef<ReturnType<typeof setTimeout>>()
  const titleTimer = useRef<ReturnType<typeof setTimeout>>()
  const [title, setTitle] = useState(doc.title)

  // Перезагружаем содержимое только при смене документа (не на каждый ввод — иначе прыгает курсор).
  useEffect(() => {
    setTitle(doc.title)
    if (bodyRef.current) bodyRef.current.innerHTML = doc.html || ''
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.id])

  const scheduleSave = () => {
    clearTimeout(bodyTimer.current)
    bodyTimer.current = setTimeout(() => {
      onChange({ html: bodyRef.current?.innerHTML ?? '' })
    }, 400)
  }

  const onTitleChange = (v: string) => {
    setTitle(v)
    clearTimeout(titleTimer.current)
    titleTimer.current = setTimeout(() => onChange({ title: v }), 400)
  }

  // Применить команду форматирования к выделению.
  const exec = (command: string, value?: string) => {
    document.execCommand(command, false, value)
    bodyRef.current?.focus()
    scheduleSave()
  }
  const block = (tag: string) => exec('formatBlock', tag)

  const tools: { key: string; label: React.ReactNode; title: string; run: () => void }[] = [
    { key: 'h1', label: 'H1', title: 'Заголовок', run: () => block('H1') },
    { key: 'h2', label: 'H2', title: 'Подзаголовок', run: () => block('H2') },
    { key: 'p', label: 'T', title: 'Обычный текст', run: () => block('P') },
    { key: 'b', label: <strong>B</strong>, title: 'Жирный', run: () => exec('bold') },
    { key: 'i', label: <em>I</em>, title: 'Курсив', run: () => exec('italic') },
    { key: 'u', label: <span style={{ textDecoration: 'underline' }}>U</span>, title: 'Подчёркнутый', run: () => exec('underline') },
    { key: 's', label: <span style={{ textDecoration: 'line-through' }}>S</span>, title: 'Зачёркнутый', run: () => exec('strikeThrough') },
    { key: 'ul', label: '•', title: 'Список', run: () => exec('insertUnorderedList') },
    { key: 'ol', label: '1.', title: 'Нумерованный список', run: () => exec('insertOrderedList') },
    { key: 'quote', label: '❝', title: 'Цитата', run: () => block('BLOCKQUOTE') },
  ]

  return (
    <div className="doc-editor">
      <div className="doc-editor__toolbar">
        <button className="doc-editor__back" onClick={onBack} title="К списку">
          ←
        </button>
        <div className="doc-editor__tools">
          {tools.map((t) => (
            <button
              key={t.key}
              className="doc-tool"
              title={t.title}
              onMouseDown={(e) => e.preventDefault()}
              onClick={t.run}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button className="doc-editor__del" onClick={onDelete} title="Удалить документ">
          <TrashIcon size={16} />
        </button>
      </div>

      <div className="doc-editor__page">
        <input
          className="doc-editor__title"
          value={title}
          placeholder="Без названия"
          onChange={(e) => onTitleChange(e.target.value)}
        />
        <div
          ref={bodyRef}
          className="doc-editor__body"
          contentEditable
          suppressContentEditableWarning
          data-placeholder="Начни писать…"
          onInput={scheduleSave}
          onBlur={() => onChange({ html: bodyRef.current?.innerHTML ?? '' })}
        />
      </div>
    </div>
  )
}
