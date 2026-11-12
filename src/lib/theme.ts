// Light, dark or follow the system (SPEC section 11 "Có chế độ sáng và tối").
// The choice is a per-browser convenience kept in localStorage; index.html
// applies it before React starts so the page does not flash.
import { readStorage, writeStorage } from './storage'

export type ThemeChoice = 'light' | 'dark' | 'system'

export const THEME_KEY = 'mto.theme'

export const THEME_LABELS: Record<ThemeChoice, string> = {
  light: 'Giao diện sáng',
  dark: 'Giao diện tối',
  system: 'Giao diện theo hệ thống',
}

export function readTheme(): ThemeChoice {
  const value = readStorage(THEME_KEY)
  return value === 'light' || value === 'dark' ? value : 'system'
}

export function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function isDark(choice: ThemeChoice): boolean {
  return choice === 'dark' || (choice === 'system' && systemPrefersDark())
}

export function applyTheme(choice: ThemeChoice): void {
  document.documentElement.classList.toggle('dark', isDark(choice))
}

export function saveTheme(choice: ThemeChoice): void {
  writeStorage(THEME_KEY, choice === 'system' ? null : choice)
  applyTheme(choice)
}

/** light, then dark, then system, then light again. */
export function nextTheme(choice: ThemeChoice): ThemeChoice {
  return choice === 'light' ? 'dark' : choice === 'dark' ? 'system' : 'light'
}
