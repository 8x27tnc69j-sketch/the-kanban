import { useEffect, useState } from 'react'
import { nanoid } from 'nanoid'
import type { SharedTask, Member } from '../types'
import { useShared } from '../lib/useShared'
import { sendAsk, sendAnswerNotify } from '../lib/qa'
import { startTelegramLogin } from '../lib/tgLogin'

function timeLabel(ts: number) {
  try {
    return new Date(ts).toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

export function QuestionDialog({
  shareId,
  task,
  members,
  me,
  onClose,
}: {
  shareId: string
  task: SharedTask
  members: Member[]
  me: Member | null
  onClose: () => void
}) {
  const addQuestion = useShared((s) => s.addQuestion)
  const answerQuestion = useShared((s) => s.answerQuestion)

  const [draft, setDraft] = useState('')
  const [answers, setAnswers] = useState<Record<string, string>>({})

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const questions = task.questions ?? []
  const isAuthor = !!me && task.author === me.id
  const nameById = (id?: string) => members.find((m) => m.id === id)?.name || 'Кто-то'

  const ask = () => {
    const text = draft.trim()
    if (!text || !me) return
    const q = { id: nanoid(), fromId: me.id, fromName: me.name, text, ts: Date.now() }
    addQuestion(shareId, task.id, q)
    if (task.author) {
      sendAsk({
        shareId,
        taskId: task.id,
        questionId: q.id,
        askerId: me.id,
        askerName: me.name,
        taskTitle: task.title,
        authorChatId: task.author,
      })
    }
    setDraft('')
  }

  const answer = (questionId: string, askerId: string) => {
    const text = (answers[questionId] || '').trim()
    if (!text || !me) return
    answerQuestion(shareId, task.id, questionId, text)
    sendAnswerNotify({
      askerChatId: askerId,
      authorName: me.name,
      taskTitle: task.title,
      answer: text,
    })
    setAnswers((a) => ({ ...a, [questionId]: '' }))
  }

  return (
    <div className="td-overlay" onClick={onClose} onPointerDown={(e) => e.stopPropagation()}>
      <div className="td qa" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="td__head">
          <div className="qa__title">
            Вопросы · <strong>{task.title}</strong>
          </div>
          <button className="btn btn--ghost" onClick={onClose} title="Закрыть">
            ✕
          </button>
        </div>

        {questions.length === 0 && (
          <div className="qa__empty">
            {isAuthor
              ? 'Пока никто не спрашивал по этой задаче.'
              : 'Вопросов ещё нет. Спроси автора — он получит сообщение в Telegram.'}
          </div>
        )}

        <div className="qa__list">
          {questions.map((q) => (
            <div className="qa__item" key={q.id}>
              <div className="qa__q">
                <span className="qa__who">{q.fromName || nameById(q.fromId)}</span>
                <span className="qa__time">{timeLabel(q.ts)}</span>
                <div className="qa__text">{q.text}</div>
              </div>

              {q.answer ? (
                <div className="qa__a">
                  <span className="qa__who">{nameById(task.author)}</span>
                  {q.answeredAt && <span className="qa__time">{timeLabel(q.answeredAt)}</span>}
                  <div className="qa__text">{q.answer}</div>
                </div>
              ) : isAuthor ? (
                <div className="qa__answer-box">
                  <textarea
                    className="qa__input"
                    placeholder="Ответить…"
                    value={answers[q.id] || ''}
                    onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                  />
                  <button className="btn btn--primary" onClick={() => answer(q.id, q.fromId)}>
                    Ответить
                  </button>
                </div>
              ) : (
                <div className="qa__pending">⏳ Ждём ответа автора</div>
              )}
            </div>
          ))}
        </div>

        {!isAuthor &&
          (me ? (
            <div className="qa__ask">
              <textarea
                className="qa__input"
                placeholder="Спросить автора по задаче…"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              <button className="btn btn--primary" onClick={ask} disabled={!draft.trim()}>
                Спросить
              </button>
              <p className="qa__hint">Автор получит сообщение в Telegram и ответит на него.</p>
            </div>
          ) : (
            <button className="tg-login-btn" onClick={() => startTelegramLogin()}>
              ✈ Войти, чтобы задать вопрос
            </button>
          ))}
      </div>
    </div>
  )
}
