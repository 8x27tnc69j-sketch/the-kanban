// Отправка уведомления о выполненной задаче через бэкенд-функцию бота.
// Эндпоинт хранит токен бота серверно; сюда летит только {name, task, recipients}.
// Пока функция не задеплоена — тихо проглатывает ошибку (фича включится позже).

const ENDPOINT = (import.meta.env.VITE_NOTIFY_URL as string) || '/api/notify'

export function notifyTaskDone(name: string, task: string, recipients: string[]) {
  if (!recipients.length) return
  try {
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name || 'Кто-то', task, recipients }),
      keepalive: true,
    }).catch(() => {})
  } catch {
    /* endpoint missing yet */
  }
}
