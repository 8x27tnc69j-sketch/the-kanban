import { create } from 'zustand'
import { applyFont } from './fonts'

const KEY = 'kanban-font'
const initial =
  (typeof localStorage !== 'undefined' && localStorage.getItem(KEY)) || 'Unbounded'

interface FontState {
  font: string
  setFont: (family: string) => void
}

export const useFont = create<FontState>((set) => {
  applyFont(initial) // apply immediately on first import
  return {
    font: initial,
    setFont: (family) => {
      applyFont(family)
      localStorage.setItem(KEY, family)
      set({ font: family })
    },
  }
})
