import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import { AppShell } from './AppShell'

const STORAGE_KEY = 'cointrail.sidebar.collapsed'

function renderShell() {
  return renderWithProviders(
    <AppShell title="Dashboard">
      <div>page content</div>
    </AppShell>,
    { route: '/dashboard' },
  )
}

function getSidebar() {
  // The phone bottom navigation also renders page labels, so scope to the sidebar.
  return screen.getByRole('navigation', { name: 'Main navigation' })
}

describe('AppShell sidebar collapse', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('starts expanded and labels the toggle as collapse', () => {
    renderShell()

    const toggle = screen.getByRole('button', { name: 'Collapse sidebar' })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(within(getSidebar()).getByText('CoinTrail')).toBeInTheDocument()
    expect(within(getSidebar()).getByText('Dashboard')).toBeInTheDocument()
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('collapses, changes the aria labels, hides the labels, and tooltips the icons', async () => {
    renderShell()

    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }))

    const toggle = screen.getByRole('button', { name: 'Expand sidebar' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(within(getSidebar()).queryByText('CoinTrail')).not.toBeInTheDocument()
    expect(within(getSidebar()).queryByText('Dashboard')).not.toBeInTheDocument()

    fireEvent.mouseOver(screen.getByRole('link', { name: 'Dashboard' }))
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Dashboard')

    fireEvent.click(toggle)
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toBeInTheDocument()
  })

  it('saves the choice to localStorage', () => {
    renderShell()

    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }))
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('false')
  })

  it('starts collapsed when the saved choice is collapsed', () => {
    window.localStorage.setItem(STORAGE_KEY, 'true')
    renderShell()

    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument()
    expect(within(getSidebar()).queryByText('Dashboard')).not.toBeInTheDocument()
  })

  it('starts expanded when storage cannot be read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked')
    })

    renderShell()

    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toBeInTheDocument()
    expect(within(getSidebar()).getByText('Dashboard')).toBeInTheDocument()
  })
})
