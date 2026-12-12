import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { User } from '../api/generated'
import { useAuth } from '../features/auth/use-auth'
import type { AuthContextValue } from '../features/auth/auth-context'
import { renderWithProviders } from '../test/render'
import { AppShell } from './AppShell'

vi.mock('../features/auth/use-auth', () => ({
  useAuth: vi.fn(),
}))

const STORAGE_KEY = 'cointrail.sidebar.collapsed'
const testUser: User = {
  id: 'user-1',
  name: 'Ananya Kumar',
  email: 'ananya@example.com',
  currency: 'USD',
  currencyChosenAt: null,
  themePreference: 'SYSTEM',
  aiEnabled: true,
  receiptScanningEnabled: true,
  chatInsightsEnabled: true,
  budgetAlertPreference: 'BOTH',
  hasPassword: true,
  emailVerifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
}
const signOut = vi.fn<() => Promise<void>>().mockResolvedValue()
const authValue: AuthContextValue = {
  user: testUser,
  isLoading: false,
  signIn: async () => testUser,
  signInWithGoogle: async () => testUser,
  signUp: async () => '',
  signOut,
  deleteAccount: async () => {},
  applyUser: () => undefined,
  clearSession: () => undefined,
}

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
    vi.mocked(useAuth).mockReturnValue(authValue)
    signOut.mockClear()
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

  it('shows the account greeting and puts settings and sign out in its menu', () => {
    renderShell()

    expect(screen.getByText('Hi, Ananya')).toBeInTheDocument()
    expect(screen.getByText('AK')).toBeInTheDocument()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Account menu for Ananya' }))

    expect(screen.getByRole('menuitem', { name: 'Settings' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toBeInTheDocument()
  })

  it('signs out from the account menu', () => {
    renderShell()

    fireEvent.click(screen.getByRole('button', { name: 'Account menu for Ananya' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }))

    expect(signOut).toHaveBeenCalledOnce()
  })
})
