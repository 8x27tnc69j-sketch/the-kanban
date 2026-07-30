import { useEffect, useRef, useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import type { Column as ColumnType } from '../types'
import { useBoard } from '../lib/store'
import { useShared } from '../lib/useShared'
import { useAuth } from '../lib/useAuth'
import { TaskCard } from './TaskCard'
import { WhiteboardIcon, ChevronIcon, BoarMark, GearIcon, ShareIcon, CheckIcon } from './icons'

export function Column({
  column,
  onOpenWhiteboard,
}: {
  column: ColumnType
  onOpenWhiteboard: (columnId: string) => void
}) {
  const renameColumn = useBoard((s) => s.renameColumn)
  const deleteColumn = useBoard((s) => s.deleteColumn)
  const setHypotheses = useBoard((s) => s.setHypotheses)
  const toggleColumnNotify = useBoard((s) => s.toggleColumnNotify)
  const makeColumnShared = useBoard((s) => s.makeColumnShared)
  const makePublic = useShared((s) => s.makePublic)

  const onMakePublic = async () => {
    const me = useAuth.getState().user
    if (!me) {
      alert('Сначала войди через Telegram (кнопка справа в шапке) — тогда можно делиться проектами.')
      return
    }
    setMenuOpen(false)
    const shareId = await makePublic(
      { title: column.title, tasks: column.tasks, done: column.done, whiteboardThumb: column.whiteboardThumb },
      { id: me.id, name: me.name, photo: me.photo },
    )
    if (!shareId) {
      alert('Не удалось создать общий проект. Попробуй ещё раз.')
      return
    }
    makeColumnShared(column.id, shareId, column.title)
    const link = `${window.location.origin}/?join=${shareId}`
    navigator.clipboard?.writeText(link)
    alert('Проект стал общим. Ссылка-приглашение скопирована — отправь другу:\n' + link)
  }
  const addTask = useBoard((s) => s.addTask)
  const restoreTask = useBoard((s) => s.restoreTask)
  const deleteDoneTask = useBoard((s) => s.deleteDoneTask)

  const [titleDraft, setTitleDraft] = useState(column.title)
  const [editingTitle, setEditingTitle] = useState(false)
  const [newTask, setNewTask] = useState('')
  const [doneOpen, setDoneOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [hyp, setHyp] = useState(column.hypotheses ?? '')
  const [hypOpen, setHypOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  // Подхватываем внешние правки гипотез (синк/другое устройство).
  useEffect(() => {
    setHyp(column.hypotheses ?? '')
  }, [column.hypotheses])

  const saveHyp = () => {
    if (hyp !== (column.hypotheses ?? '')) setHypotheses(column.id, hyp)
  }

  useEffect(() => {
    if (!menuOpen) return
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [menuOpen])

  const { setNodeRef, isOver } = useDroppable({ id: column.id })

  const submitTask = () => {
    const t = newTask.trim()
    if (!t) return
    addTask(column.id, t)
    setNewTask('')
  }

  const saveTitle = () => {
    const t = titleDraft.trim()
    if (t && t !== column.title) renameColumn(column.id, t)
    else setTitleDraft(column.title)
    setEditingTitle(false)
  }

  const isInbox = column.title.trim().toLowerCase() === 'входящие'

  return (
    <section className="column">
      <header className="column__head">
        {isInbox ? (
          <h2 className="column__title column__title--inbox" title="Входящие — бот складывает сюда задачи">
            <BoarMark size={22} className="column__inbox-boar" />
            <span className="column__count">{column.tasks.length}</span>
          </h2>
        ) : editingTitle ? (
          <input
            className="column__title-edit"
            autoFocus
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') saveTitle()
              if (e.key === 'Escape') {
                setTitleDraft(column.title)
                setEditingTitle(false)
              }
            }}
          />
        ) : (
          <h2 className="column__title" title="Двойной клик — переименовать" onDoubleClick={() => setEditingTitle(true)}>
            {column.title}
            <span className="column__count">{column.tasks.length}</span>
          </h2>
        )}

        <div className="column__actions">
          <button
            className="btn btn--icon"
            title="Открыть вайтборд проекта"
            onClick={() => onOpenWhiteboard(column.id)}
          >
            <WhiteboardIcon size={16} />
          </button>

          <div className="col-menu" ref={menuRef}>
            <button
              className="btn btn--icon"
              title="Настройки проекта"
              onClick={() => setMenuOpen((v) => !v)}
            >
              <GearIcon size={16} />
            </button>

            {menuOpen && (
              <div className="col-menu__panel">
                <button className="col-menu__item" onClick={onMakePublic}>
                  <ShareIcon size={16} />
                  Сделать публичным
                </button>

                <label className="col-menu__item col-menu__toggle">
                  <input
                    type="checkbox"
                    checked={!!column.notify}
                    onChange={() => toggleColumnNotify(column.id)}
                  />
                  <span>Уведомлять бота</span>
                </label>
                <p className="col-menu__hint">
                  Выполнение задач этого проекта пишет получателям: «Имя сделал задачу».
                </p>

                <div className="col-menu__sep" />
                <button
                  className="col-menu__item col-menu__item--danger"
                  onClick={() => {
                    if (confirm(`Удалить проект «${column.title}» со всеми задачами?`)) {
                      deleteColumn(column.id)
                    }
                  }}
                >
                  Удалить проект
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div ref={setNodeRef} className={`column__body${isOver ? ' column__body--over' : ''}`}>
        <SortableContext items={column.tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {column.tasks.map((task) => (
            <TaskCard key={task.id} columnId={column.id} task={task} />
          ))}
        </SortableContext>
        {column.tasks.length === 0 && <div className="column__empty">Нет активных задач</div>}
      </div>

      <div className="column__add">
        <input
          className="column__add-input"
          placeholder="+ Новая задача"
          value={newTask}
          onChange={(e) => setNewTask(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submitTask()
          }}
        />
        <button
          className="column__add-btn"
          title="Добавить задачу"
          onClick={submitTask}
          disabled={!newTask.trim()}
        >
          <CheckIcon size={16} />
        </button>
      </div>

      {/* Раздел «Сделано» — свёрнут по умолчанию */}
      <div className={`done${doneOpen ? ' done--open' : ''}`}>
        <button className="done__toggle" onClick={() => setDoneOpen((v) => !v)}>
          <ChevronIcon size={14} className="done__chevron" />
          <span>Сделано</span>
          <span className="done__count">{column.done.length}</span>
        </button>
        {doneOpen && (
          <div className="done__list">
            {column.done.length === 0 && <div className="done__empty">Пока пусто</div>}
            {column.done.map((task) => (
              <div key={task.id} className="done__item">
                <span className="done__item-title">{task.title}</span>
                <span className="done__item-actions">
                  <button title="Вернуть в работу" onClick={() => restoreTask(column.id, task.id)}>
                    ↩
                  </button>
                  <button title="Удалить" onClick={() => deleteDoneTask(column.id, task.id)}>
                    ✕
                  </button>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Превью вайтборда — клик разворачивает на весь экран */}
      <button
        className="wb-preview"
        title="Открыть вайтборд проекта"
        onClick={() => onOpenWhiteboard(column.id)}
      >
        {column.whiteboardThumb ? (
          <img className="wb-preview__img" src={column.whiteboardThumb} alt="Превью вайтборда" />
        ) : (
          <span className="wb-preview__empty">
            <WhiteboardIcon size={22} />
            Вайтборд
          </span>
        )}
      </button>

      {/* Гипотезы — свободный блок, можно хаотично нагружать текстом */}
      <div className={`hyp${hypOpen ? ' hyp--open' : ''}`}>
        <button className="hyp__toggle" onClick={() => setHypOpen((v) => !v)}>
          <ChevronIcon size={14} className="hyp__chevron" />
          <span>Гипотезы</span>
          {!hypOpen && hyp.trim() && <span className="hyp__dot" title="Есть записи" />}
        </button>
        {hypOpen && (
          <textarea
            className="hyp__area"
            value={hyp}
            placeholder="Накидывай гипотезы — что угодно, как угодно…"
            onChange={(e) => setHyp(e.target.value)}
            onBlur={saveHyp}
          />
        )}
      </div>
    </section>
  )
}
