type IconProps = { size?: number; className?: string }

const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

/** Доска с карандашом — открыть вайтборд. */
export function WhiteboardIcon({ size = 16, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <rect x="2.5" y="3.5" width="13" height="11" rx="2" />
      <path d="M5.5 7.5h5M5.5 10.5h3" opacity="0.6" />
      <path d="M11.7 16.8l1.2-3.3 6-6 2.1 2.1-6 6-3.3 1.2z" />
      <path d="M17.6 7.2l2.1 2.1" />
    </svg>
  )
}

/** Облачко диалога — вопрос к задаче. */
export function ChatIcon({ size = 16, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M20 11.5a7.5 7.5 0 0 1-10.5 6.86L4 19l1.14-4.5A7.5 7.5 0 1 1 20 11.5z" />
      <path d="M9 10.5h6M9 13.5h4" opacity="0.7" />
    </svg>
  )
}

/** Шестерёнка — настройки. */
export function GearIcon({ size = 16, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v2.2M12 19.3v2.2M21.5 12h-2.2M4.7 12H2.5M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6M18.7 18.7l-1.6-1.6M6.9 6.9L5.3 5.3" />
    </svg>
  )
}

/** Галочка. */
export function CheckIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base} strokeWidth={2.4}>
      <path d="M5 12.5l4.5 4.5L19 6.5" />
    </svg>
  )
}

/** Шеврон (раскрытие раздела). */
export function ChevronIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base} strokeWidth={2}>
      <path d="M8 10l4 4 4-4" />
    </svg>
  )
}

/** Курсор — режим выделения (рисование выключено). */
export function CursorIcon({ size = 18, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M5 3l6.5 16 2.2-6.3 6.3-2.2L5 3z" />
    </svg>
  )
}

/** Карандаш. */
export function PenIcon({ size = 18, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M4 20l4-1 11-11-3-3L5 16l-1 4z" />
      <path d="M14.5 6.5l3 3" />
    </svg>
  )
}

/** Ластик. */
export function EraserIcon({ size = 18, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M8 20H5l-2-2a2 2 0 0 1 0-3l9-9 5 5-7 7" />
      <path d="M8 20h12" />
      <path d="M10 9l5 5" />
    </svg>
  )
}

/** Логотип — морда кабана. */
export function BoarLogo({ size = 26, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className}>
      <defs>
        <linearGradient id="boar-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5b9dff" />
          <stop offset="1" stopColor="#7a5cff" />
        </linearGradient>
      </defs>
      <g fill="url(#boar-grad)">
        {/* уши */}
        <path d="M11 11 L7 4.5 L16.5 9 Z" />
        <path d="M29 11 L33 4.5 L23.5 9 Z" />
        {/* голова */}
        <path d="M20 7 C12.5 7 8.2 12 9 18.6 C9.6 23.6 13 28 20 28 C27 28 30.4 23.6 31 18.6 C31.8 12 27.5 7 20 7 Z" />
      </g>
      {/* пятак */}
      <ellipse cx="20" cy="22.2" rx="6.6" ry="5" fill="#000" opacity="0.22" />
      <ellipse cx="17.4" cy="22.2" rx="1.2" ry="1.7" fill="#fff" />
      <ellipse cx="22.6" cy="22.2" rx="1.2" ry="1.7" fill="#fff" />
      {/* глаза */}
      <circle cx="14.8" cy="14.8" r="1.3" fill="#fff" />
      <circle cx="25.2" cy="14.8" r="1.3" fill="#fff" />
      {/* клыки */}
      <path d="M14 25.2 C12 27.2 12.6 30.2 14.7 30.6 C13.3 28.8 13.3 26.9 14 25.2 Z" fill="#fff" />
      <path d="M26 25.2 C28 27.2 27.4 30.2 25.3 30.6 C26.7 28.8 26.7 26.9 26 25.2 Z" fill="#fff" />
    </svg>
  )
}

/** Морда кабана (фронт, сметающие клыки — вариант А) — логотип и значок инбокса. */
export function BoarMark({ size, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M30 26 L22 12" />
      <path d="M70 26 L78 12" />
      <path d="M28 32 C20 42 20 58 30 68 C36 73 43 78 50 78 C57 78 64 73 70 68 C80 58 80 42 72 32" />
      <ellipse cx="50" cy="60" rx="13" ry="10" />
      <circle cx="44" cy="60" r="2.4" fill="currentColor" stroke="none" />
      <circle cx="56" cy="60" r="2.4" fill="currentColor" stroke="none" />
      <circle cx="37" cy="45" r="2.6" fill="currentColor" stroke="none" />
      <circle cx="63" cy="45" r="2.6" fill="currentColor" stroke="none" />
      <path d="M42 70 C30 72 22 62 25 48" />
      <path d="M58 70 C70 72 78 62 75 48" />
    </svg>
  )
}

/** Поделиться. */
export function ShareIcon({ size = 16, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
    </svg>
  )
}

/** Канцелярская кнопка — закрепить поверх всех окон. */
export function PinIcon({ size = 16, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M9 3h6l-1 5 3 3v2H7v-2l3-3-1-5z" />
      <path d="M12 13v8" />
    </svg>
  )
}

/** Корзина — стереть всё. */
export function TrashIcon({ size = 18, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13" />
    </svg>
  )
}

/** Плюс — создать. */
export function PlusIcon({ size = 18, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base} strokeWidth={2}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

/** Лист с текстом — документы. */
export function DocIcon({ size = 16, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M6 3h8l4 4v14a0 0 0 0 1 0 0H6a0 0 0 0 1 0 0V3z" />
      <path d="M14 3v4h4" />
      <path d="M8.5 12h7M8.5 15.5h7M8.5 8.5h3" opacity="0.7" />
    </svg>
  )
}

/** Доска (колонки) — канбан. */
export function BoardIcon({ size = 16, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <rect x="3" y="4" width="6" height="16" rx="1.5" />
      <rect x="15" y="4" width="6" height="10" rx="1.5" />
    </svg>
  )
}

/** Квадраты в линию — лента. */
export function StripIcon({ size = 16, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <rect x="3" y="7" width="8" height="8" rx="1.5" />
      <rect x="13" y="7" width="8" height="8" rx="1.5" />
    </svg>
  )
}
