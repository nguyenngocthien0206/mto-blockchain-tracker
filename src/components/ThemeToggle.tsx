import { Monitor, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { applyTheme, nextTheme, readTheme, saveTheme, THEME_LABELS, type ThemeChoice } from '../lib/theme'

const ICONS = { light: Sun, dark: Moon, system: Monitor }

/** One button that cycles light, dark, system; the label says the current choice. */
export function ThemeToggle() {
  const [choice, setChoice] = useState<ThemeChoice>(readTheme)

  // While following the system, react when the system switches.
  useEffect(() => {
    if (choice !== 'system' || typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme('system')
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [choice])

  const Icon = ICONS[choice]
  return (
    <button
      type="button"
      onClick={() => {
        const next = nextTheme(choice)
        saveTheme(next)
        setChoice(next)
      }}
      aria-label={`${THEME_LABELS[choice]} (bấm để đổi)`}
      title={THEME_LABELS[choice]}
      className="rounded-md p-2 text-slate-600 hover:bg-slate-100"
    >
      <Icon className="size-4" aria-hidden />
    </button>
  )
}
