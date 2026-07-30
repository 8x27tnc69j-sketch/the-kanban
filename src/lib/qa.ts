// Вопросы к задачам общих проектов → бот пишет автору / спросившему.
// Токен бота живёт серверно (Vercel-функция /api/qa). В деве функции нет —
// тихо проглатываем ошибку, вопрос всё равно записывается и синхронизируется.

const ENDPOINT = (import.meta.env.VITE_QA_URL as string) || '/api/qa'

function post(payload: Record<string, unknown>) {
  try {
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {})
  } catch {
    /* endpoint missing yet */
  }
}

/** DM автору задачи: «Имя спрашивает, когда будет готово…» + связь reply→вопрос. */
export function sendAsk(args: {
  shareId: string
  taskId: string
  questionId: string
  askerId: string
  askerName: string
  taskTitle: string
  authorChatId: string
}) {
  post({ action: 'ask', ...args })
}

/** DM спросившему, когда автор ответил прямо в интерфейсе. */
export function sendAnswerNotify(args: {
  askerChatId: string
  authorName: string
  taskTitle: string
  answer: string
}) {
  post({ action: 'answer', ...args })
}

/** DM участнику, которого отметили (@) в комментарии к задаче. */
export function sendMention(args: {
  memberChatId: string
  byName: string
  taskTitle: string
  comment: string
}) {
  post({ action: 'mention', ...args })
}
