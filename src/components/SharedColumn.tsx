import { useEffect, useState } from 'react'
import { useShared } from '../lib/useShared'
import { useAuth } from '../lib/useAuth'
import { useBoard } from '../lib/store'
import type { SharedTask, Member } from '../types'
import { ChevronIcon, ShareIcon, CheckIcon, WhiteboardIcon, ChatIcon, PenIcon } from './icons'
import { startTelegramLogin } from '../lib/tgLogin'
import { QuestionDialog } from './QuestionDialog'
import { TaskDetail } from './TaskDetail'
import { sendMention } from '../lib/qa'

function Avatar({ member }: { member?: Member }) {
  if (!member) return null
  return member.photo ? (
    <img className="shared-ava" src={member.photo} alt="" title={member.name} />
  ) : (
    <span className="shared-ava shared-ava--ph" title={member.name}>
      {member.name.slice(0, 1)}
    </span>
  )
}

export function SharedColumn({
  localId,
  shareId,
  onOpenWhiteboard,
}: {
  localId: string
  shareId: string
  onOpenWhiteboard: (shareId: string, title: string) => void
}) {
  const data = useShared((s) => s.shared[shareId])
  const subscribe = useShared((s) => s.subscribe)
  const addTask = useShared((s) => s.addTask)
  const completeTask = useShared((s) => s.completeTask)
  const restoreTask = useShared((s) => s.restoreTask)
  const deleteTask = useShared((s) => s.deleteTask)
  const deleteDoneTask = useShared((s) => s.deleteDoneTask)
  const updateSharedTask = useShared((s) => s.updateTask)
  const me = useAuth((s) => s.user)
  const deleteColumn = useBoard((s) => s.deleteColumn)

  const [newTask, setNewTask] = useState('')
  const [doneOpen, setDoneOpen] = useState(false)
  const [qTaskId, setQTaskId] = useState<string | null>(null)
  const [editTaskId, setEditTaskId] = useState<string | null>(null)

  useEffect(() => {
    subscribe(shareId)
  }, [shareId, subscribe])

  if (!data) {
    return (
      <section className="column">
        <div className="column__empty" style={{ margin: 14 }}>
          Загрузка общего проекта…
        </div>
      </section>
    )
  }

  const { column, members, ownerId } = data
  const memberById = (id?: string) => members.find((m) => m.id === id)
  const canEdit = (t: SharedTask) => !!me && t.author === me.id

  const submit = () => {
    const t = newTask.trim()
    if (!t || !me) return
    addTask(shareId, t, me.id)
    setNewTask('')
  }

  const copyLink = () => {
    const link = `${window.location.origin}/?join=${shareId}`
    navigator.clipboard?.writeText(link)
    alert('Ссылка на проект скопирована:\n' + link)
  }

  return (
    <section className="column column--shared">
      <header className="column__head">
        <h2 className="column__title" title="Общий проект">
          🐗 {column.title}
          <span className="column__count">{column.tasks.length}</span>
        </h2>
        <div className="column__actions">
          <div className="shared-members">
            {members.slice(0, 4).map((m) => (
              <Avatar key={m.id} member={m} />
            ))}
            {members.length > 4 && <span className="shared-more">+{members.length - 4}</span>}
          </div>
          <button
            className="btn btn--icon"
            title="Открыть общий вайтборд"
            onClick={() => onOpenWhiteboard(shareId, column.title)}
          >
            <WhiteboardIcon size={16} />
          </button>
          <button className="btn btn--icon" title="Скопировать ссылку-приглашение" onClick={copyLink}>
            <ShareIcon size={16} />
          </button>
          <button
            className="btn btn--icon"
            title="Убрать у себя (у остальных останется)"
            onClick={() => {
              if (confirm('Убрать общий проект из своей доски?')) deleteColumn(localId)
            }}
          >
            ✕
          </button>
        </div>
      </header>

      <div className="column__body">
        {column.tasks.map((task) => {
          const editable = canEdit(task)
          return (
            <div className={`card${editable ? '' : ' card--readonly'}`} key={task.id}>
              <div className="card__row">
                <button
                  className="card__check"
                  title={editable ? 'Отметить выполненной' : 'Чужая задача'}
                  disabled={!editable}
                  onClick={() => editable && completeTask(shareId, task.id)}
                >
                  <CheckIcon size={12} className="card__check-mark" />
                </button>
                <div
                  className={`card__body${me ? '' : ' card__body--ro'}`}
                  onClick={() => me && setEditTaskId(task.id)}
                >
                  <div className="card__title">{task.title}</div>
                </div>
                {me && (
                  <button
                    className="card__edit-btn"
                    title={editable ? 'Редактировать задачу' : 'Добавить содержание'}
                    onClick={() => setEditTaskId(task.id)}
                  >
                    <PenIcon size={14} />
                  </button>
                )}
                {(() => {
                  const qs = task.questions ?? []
                  const fresh = qs.some((q) => !q.answer)
                  return (
                    <button
                      className={`card__qbtn${fresh ? ' card__qbtn--fresh' : ''}`}
                      title="Вопросы по задаче"
                      onClick={() => setQTaskId(task.id)}
                    >
                      <ChatIcon size={15} />
                      {qs.length > 0 && <span className="card__qbadge">{qs.length}</span>}
                    </button>
                  )
                })()}
                <Avatar member={memberById(task.author)} />
                {editable && (
                  <button className="card__delete" title="Удалить" onClick={() => deleteTask(shareId, task.id)}>
                    ✕
                  </button>
                )}
              </div>
            </div>
          )
        })}
        {column.tasks.length === 0 && <div className="column__empty">Нет активных задач</div>}
      </div>

      <div className="column__add">
        {me ? (
          <>
            <input
              className="column__add-input"
              placeholder="+ Новая задача"
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submit()
              }}
            />
            <button
              className="column__add-btn"
              title="Добавить задачу"
              onClick={submit}
              disabled={!newTask.trim()}
            >
              <CheckIcon size={16} />
            </button>
          </>
        ) : (
          <button className="tg-login-btn shared-login-btn" onClick={() => startTelegramLogin()}>
            ✈ Войти, чтобы добавлять
          </button>
        )}
      </div>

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
                <Avatar member={memberById(task.author)} />
                <span className="done__item-title">{task.title}</span>
                {canEdit(task) && (
                  <span className="done__item-actions">
                    <button title="Вернуть" onClick={() => restoreTask(shareId, task.id)}>
                      ↩
                    </button>
                    <button title="Удалить" onClick={() => deleteDoneTask(shareId, task.id)}>
                      ✕
                    </button>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <button
        className="wb-preview"
        title="Открыть общий вайтборд"
        onClick={() => onOpenWhiteboard(shareId, column.title)}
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

      <div className="shared-owner">
        {ownerId === me?.id ? 'Твой проект · общий' : `Общий · владелец ${memberById(ownerId)?.name || ''}`}
      </div>

      {qTaskId &&
        (() => {
          const t =
            column.tasks.find((x) => x.id === qTaskId) ||
            column.done.find((x) => x.id === qTaskId)
          if (!t) return null
          return (
            <QuestionDialog
              shareId={shareId}
              task={t}
              members={members}
              me={me}
              onClose={() => setQTaskId(null)}
            />
          )
        })()}

      {editTaskId &&
        (() => {
          const t = column.tasks.find((x) => x.id === editTaskId)
          if (!t) return null
          return (
            <TaskDetail
              task={t}
              onUpdate={(patch) => updateSharedTask(shareId, t.id, patch)}
              onClose={() => setEditTaskId(null)}
              titleEditable={canEdit(t)}
              members={members}
              onMentions={(ids, noteText) => {
                const by = me?.name || 'Коллега'
                ids
                  .filter((id) => id !== me?.id)
                  .forEach((id) =>
                    sendMention({
                      memberChatId: id,
                      byName: by,
                      taskTitle: t.title,
                      comment: noteText,
                    }),
                  )
              }}
            />
          )
        })()}
    </section>
  )
}
