// Шрифты: Unbounded по умолчанию + 14 альтернатив. Все с поддержкой кириллицы.
// Грузятся с Google Fonts по требованию (только выбранный).

export interface FontDef {
  label: string
  family: string
  category: 'sans' | 'serif' | 'mono' | 'display'
  weights: string
}

export const FONTS: FontDef[] = [
  { label: 'Unbounded', family: 'Unbounded', category: 'display', weights: '300;400;500;700' },
  { label: 'Inter', family: 'Inter', category: 'sans', weights: '300;400;500;700' },
  { label: 'Manrope', family: 'Manrope', category: 'sans', weights: '300;400;500;700' },
  { label: 'Montserrat', family: 'Montserrat', category: 'sans', weights: '300;400;500;700' },
  { label: 'Roboto', family: 'Roboto', category: 'sans', weights: '300;400;500;700' },
  { label: 'Golos Text', family: 'Golos Text', category: 'sans', weights: '400;500;700' },
  { label: 'Onest', family: 'Onest', category: 'sans', weights: '300;400;500;700' },
  { label: 'Rubik', family: 'Rubik', category: 'sans', weights: '300;400;500;700' },
  { label: 'Nunito', family: 'Nunito', category: 'sans', weights: '300;400;500;700' },
  { label: 'Comfortaa', family: 'Comfortaa', category: 'display', weights: '300;400;500;700' },
  { label: 'Oswald', family: 'Oswald', category: 'sans', weights: '300;400;500;700' },
  { label: 'Russo One', family: 'Russo One', category: 'display', weights: '400' },
  { label: 'Lora', family: 'Lora', category: 'serif', weights: '400;500;700' },
  { label: 'Playfair Display', family: 'Playfair Display', category: 'serif', weights: '400;500;700;900' },
  { label: 'JetBrains Mono', family: 'JetBrains Mono', category: 'mono', weights: '300;400;500;700' },
]

const FALLBACK: Record<FontDef['category'], string> = {
  sans: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "'Courier New', monospace",
  display: "'Segoe UI', Arial, sans-serif",
}

const loaded = new Set<string>()
let preconnected = false

function ensurePreconnect() {
  if (preconnected) return
  preconnected = true
  for (const href of ['https://fonts.googleapis.com', 'https://fonts.gstatic.com']) {
    const link = document.createElement('link')
    link.rel = 'preconnect'
    link.href = href
    if (href.includes('gstatic')) link.crossOrigin = 'anonymous'
    document.head.appendChild(link)
  }
}

export function loadFont(f: FontDef) {
  if (loaded.has(f.family)) return
  loaded.add(f.family)
  ensurePreconnect()
  const fam = f.family.replace(/ /g, '+')
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = `https://fonts.googleapis.com/css2?family=${fam}:wght@${f.weights}&display=swap`
  document.head.appendChild(link)
}

export function fontStack(f: FontDef): string {
  return `'${f.family}', ${FALLBACK[f.category]}`
}

export function applyFont(family: string) {
  const f = FONTS.find((x) => x.family === family) ?? FONTS[0]
  loadFont(f)
  document.documentElement.style.setProperty('--font', fontStack(f))
}
