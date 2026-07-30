import { create } from 'zustand'
import { applyTheme } from './theme'

const KEY = 'kanban-theme-bg'
const initial =
  (typeof localStorage !== 'undefined' && localStorage.getItem(KEY)) || '#0f1115'

interface ThemeState {
  bg: string
  isDark: boolean
  setBg: (color: string) => void
}

export const useTheme = create<ThemeState>((set) => {
  const theme = applyTheme(initial) // apply immediately on first import
  return {
    bg: initial,
    isDark: theme.isDark,
    setBg: (color) => {
      const t = applyTheme(color)
      localStorage.setItem(KEY, color)
      set({ bg: color, isDark: t.isDark })
    },
  }
})
