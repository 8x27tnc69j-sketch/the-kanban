import { useState } from 'react'
import { useDocs } from '../lib/useDocs'
import { DocEditor } from './DocEditor'
import { PlusIcon, DocIcon } from './icons'

function snippet(html: string): string {
  if (!html) return ''
  const tmp = document.createElement('div')
  tmp.innerHTML = html
  return (tmp.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80)
}

function dateLabel(ts: number): string {
  if (!ts) return ''
  try {
    return new Date(ts).toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' })
  } catch {
    return ''
  }
}

export function Documents() {
  const docs = useDocs((s) => s.docs)
  const addDoc = useDocs((s) => s.addDoc)
  const updateDoc = useDocs((s) => s.updateDoc)
  const deleteDoc = useDocs((s) => s.deleteDoc)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = docs.find((d) => d.id === selectedId) || null

  const create = () => {
    const id = addDoc()
    setSelectedId(id)
  }

  const remove = (id: string) => {
    if (confirm('Удалить документ?')) {
      deleteDoc(id)
      if (selectedId === id) setSelectedId(null)
    }
  }

  return (
    <div className={`docs${selected ? ' docs--editing' : ''}`}>
      <aside className="docs__list">
        <div className="docs__list-head">
          <h2 className="docs__list-title">Документы</h2>
          <button className="docs__new" onClick={create} title="Новый документ">
            <PlusIcon size={18} />
          </button>
        </div>

        {docs.length === 0 && <div className="docs__empty">Пока нет документов. Нажми +</div>}

        <div className="docs__items">
          {docs.map((d) => (
            <button
              key={d.id}
              className={`docs__item${d.id === selectedId ? ' docs__item--active' : ''}`}
              onClick={() => setSelectedId(d.id)}
            >
              <span className="docs__item-title">{d.title.trim() || 'Без названия'}</span>
              <span className="docs__item-sub">
                {snippet(d.html) || 'Пустой документ'}
              </span>
              <span className="docs__item-date">{dateLabel(d.updatedAt)}</span>
            </button>
          ))}
        </div>
      </aside>

      <main className="docs__main">
        {selected ? (
          <DocEditor
            key={selected.id}
            doc={selected}
            onChange={(patch) => updateDoc(selected.id, patch)}
            onDelete={() => remove(selected.id)}
            onBack={() => setSelectedId(null)}
          />
        ) : (
          <div className="docs__placeholder">
            <DocIcon size={40} />
            <p>Выбери документ слева или создай новый</p>
            <button className="btn btn--primary" onClick={create}>
              <PlusIcon size={16} /> Новый документ
            </button>
          </div>
        )}
      </main>
    </div>
  )
}
