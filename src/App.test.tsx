import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from './App'
import { NAV_ITEMS } from './nav'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  )
}

describe('app shell', () => {
  it('shows the five main menu items in the order of the proposal', () => {
    renderAt('/')
    const nav = screen.getByRole('navigation', { name: 'Menu chính' })
    const labels = within(nav)
      .getAllByRole('link')
      .map((link) => link.textContent)
    expect(labels.slice(0, 5)).toEqual(['Tổng quan', 'Lô hàng', 'Chứng từ', 'Tiến độ', 'Chi phí'])
  })

  it.each(NAV_ITEMS.map((item) => [item.path, item.label]))('route %s shows the page "%s" with an empty state', (path, label) => {
    renderAt(path)
    expect(screen.getByRole('heading', { level: 1, name: label })).toBeInTheDocument()
  })

  it('moves between pages from the menu', async () => {
    const user = userEvent.setup()
    renderAt('/')
    const nav = screen.getByRole('navigation', { name: 'Menu chính' })
    await user.click(within(nav).getByRole('link', { name: 'Chi phí' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Chi phí' })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Chi phí' })).toHaveAttribute('aria-current', 'page')
  })

  it('shows a not-found page for unknown paths', () => {
    renderAt('/khong-co')
    expect(screen.getByText('Không tìm thấy trang')).toBeInTheDocument()
  })

  it('opens and closes the mobile drawer', async () => {
    const user = userEvent.setup()
    renderAt('/')
    await user.click(screen.getByRole('button', { name: 'Mở menu' }))
    expect(screen.getAllByRole('navigation', { name: 'Menu chính' })).toHaveLength(2)
    await user.click(screen.getAllByRole('button', { name: 'Đóng menu' })[0])
    expect(screen.getAllByRole('navigation', { name: 'Menu chính' })).toHaveLength(1)
  })
})
