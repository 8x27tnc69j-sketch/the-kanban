// Тема приложения. Пользователь выбирает цвет фона, остальное (текст, линии,
// поверхности, акцент) подбирается автоматически под максимальную читаемость.

type RGB = [number, number, number]

function hexToRgb(hex: string): RGB {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const int = parseInt(full, 16)
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255]
}

function rgbToHex([r, g, b]: RGB): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0'))
      .join('')
  )
}

/** Линейная интерполяция между двумя hex-цветами. t=0 → a, t=1 → b. */
function mix(a: string, b: string, t: number): string {
  const A = hexToRgb(a)
  const B = hexToRgb(b)
  return rgbToHex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t])
}

/** Относительная яркость по WCAG. */
export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export interface Theme {
  bg: string
  isDark: boolean
  vars: Record<string, string>
}

export function deriveTheme(bg: string): Theme {
  const isDark = luminance(bg) < 0.45
  // «чернила» — противоположный полюс, к которому подмешиваем поверхности и текст
  const ink = isDark ? '#ffffff' : '#06080c'
  const text = isDark ? '#f4f5f7' : '#15171d'
  const textDim = isDark ? mix(bg, '#ffffff', 0.5) : mix(bg, '#000000', 0.48)
  const accent = isDark ? '#5b9dff' : '#2f6bff'

  const vars: Record<string, string> = {
    '--bg': bg,
    '--bg-elev': mix(bg, ink, isDark ? 0.06 : 0.045),
    '--bg-col': mix(bg, ink, isDark ? 0.035 : 0.03),
    '--card': mix(bg, ink, isDark ? 0.09 : 0.06),
    '--card-hover': mix(bg, ink, isDark ? 0.14 : 0.1),
    '--border': isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.13)',
    '--text': text,
    '--text-dim': textDim,
    '--accent': accent,
    '--accent-soft': isDark ? 'rgba(91,157,255,0.16)' : 'rgba(47,107,255,0.13)',
    '--danger': isDark ? '#ff6b78' : '#e23b4a',
  }
  return { bg, isDark, vars }
}

export function applyTheme(bg: string): Theme {
  const theme = deriveTheme(bg)
  const root = document.documentElement
  for (const [key, value] of Object.entries(theme.vars)) {
    root.style.setProperty(key, value)
  }
  root.style.colorScheme = theme.isDark ? 'dark' : 'light'
  return theme
}

export const BG_PRESETS: { name: string; value: string }[] = [
  { name: 'Графит', value: '#0f1115' },
  { name: 'Ночь', value: '#11131a' },
  { name: 'Сланец', value: '#1b2230' },
  { name: 'Уголь', value: '#161616' },
  { name: 'Хвоя', value: '#0e1a16' },
  { name: 'Бумага', value: '#f5f3ee' },
  { name: 'Белый', value: '#ffffff' },
  { name: 'Песок', value: '#e9e2d4' },
  { name: 'Мята', value: '#e6f0ea' },
]
