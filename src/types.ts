export interface Task {
  id: string
  title: string
  description?: string
  /** Свободное поле-заметка внутри раскрытой задачи. */
  note?: string
  /** Галерея: data-URL картинок (вручную или присланных ботом). */
  images?: string[]
  /** Прикреплённые файлы (присланные ботом) — ссылка + имя. */
  files?: { url: string; name: string }[]
}

export interface Column {
  id: string
  title: string
  tasks: Task[]
  /** Завершённые задачи этой колонки — раздел «Сделано» внизу. */
  done: Task[]
  /** data-URL миниатюры вайтборда (SVG) для превью под колонкой. */
  whiteboardThumb?: string
  /** Уведомлять бота при выполнении задач этого проекта. */
  notify?: boolean
  /** Если задано — это «ссылка» на общий проект; данные лежат в общей строке. */
  sharedId?: string
  /** Свободный блок «Гипотезы» под вайтбордом — можно хаотично нагружать текстом. */
  hypotheses?: string
}

/** Участник общего проекта. */
export interface Member {
  id: string
  name: string
  photo: string
}

/** Вопрос к задаче общего проекта (через бота к автору задачи). */
export interface TaskQuestion {
  id: string
  fromId: string // tg id спросившего
  fromName: string
  text: string
  ts: number
  answer?: string
  answeredAt?: number
}

/** Задача общего проекта — с автором. */
export interface SharedTask extends Task {
  author?: string // tg id создателя
  questions?: TaskQuestion[]
}

/** Содержимое общей строки boards `s_<shareId>`. */
export interface SharedData {
  column: {
    title: string
    tasks: SharedTask[]
    done: SharedTask[]
    whiteboardThumb?: string
  }
  ownerId: string
  members: Member[]
}

export interface BoardData {
  columns: Column[]
}

export type SyncStatus = 'local' | 'connecting' | 'synced' | 'error'
