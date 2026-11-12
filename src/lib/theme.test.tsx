import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { ThemeToggle } from '../components/ThemeToggle'
import { nextTheme, readTheme, saveTheme, THEME_KEY } from './theme'

afterEach(() => document.documentElement.classList.remove('dark'))

describe('theme', () => {
  it('follows the system until the person picks light or dark', () => {
    expect(readTheme()).toBe('system')
    saveTheme('dark')
    expect(window.localStorage.getItem(THEME_KEY)).toBe('dark')
    expect(document.documentElement).toHaveClass('dark')
    saveTheme('light')
    expect(document.documentElement).not.toHaveClass('dark')
    saveTheme('system')
    expect(window.localStorage.getItem(THEME_KEY)).toBeNull()
  })

  it('cycles light, dark, system', () => {
    expect([nextTheme('light'), nextTheme('dark'), nextTheme('system')]).toEqual(['dark', 'system', 'light'])
  })

  it('ignores an unknown stored value', () => {
    window.localStorage.setItem(THEME_KEY, 'blue')
    expect(readTheme()).toBe('system')
  })

  it('the toggle says the current choice and switches the page class', async () => {
    const user = userEvent.setup()
    render(<ThemeToggle />)
    await user.click(screen.getByRole('button', { name: /Giao diện theo hệ thống/ }))
    expect(screen.getByRole('button', { name: /Giao diện sáng/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Giao diện sáng/ }))
    expect(screen.getByRole('button', { name: /Giao diện tối/ })).toBeInTheDocument()
    expect(document.documentElement).toHaveClass('dark')
  })
})
