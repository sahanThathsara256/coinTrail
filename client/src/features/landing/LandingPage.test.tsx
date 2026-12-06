import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../test/render'
import { LandingPage } from './LandingPage'

const signedInUser = {
  id: 'user-1',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  emailVerifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
}

function renderLandingPage() {
  return renderWithProviders(<LandingPage />)
}

describe('LandingPage', () => {
  it('shows the headline and both account actions', () => {
    renderLandingPage()

    expect(
      screen.getByRole('heading', { level: 1, name: /know where every coin goes/i }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /sign up/i }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('link', { name: /sign in/i }).length).toBeGreaterThan(0)
  })

  it('points account actions at the sign-up and sign-in routes', () => {
    renderLandingPage()

    const signUpLinks = screen.getAllByRole('link', { name: /sign up/i })
    const signInLinks = screen.getAllByRole('link', { name: /sign in/i })

    expect(signUpLinks.every((link) => link.getAttribute('href') === '/sign-up')).toBe(true)
    expect(signInLinks.every((link) => link.getAttribute('href') === '/sign-in')).toBe(true)
  })

  it('labels the previews as sample data and explains the privacy model', () => {
    renderLandingPage()

    expect(screen.getByRole('heading', { name: /a clear view of your money/i })).toBeInTheDocument()
    expect(screen.getAllByText(/sample data/i).length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: /your data stays yours/i })).toBeInTheDocument()
    expect(screen.getByText(/your name and email are never sent/i)).toBeInTheDocument()
  })

  it('shows Go to dashboard instead of account actions when signed in', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ data: { user: signedInUser } }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
      ),
    )

    renderLandingPage()

    const dashboardLinks = await screen.findAllByRole('link', { name: /go to dashboard/i })
    expect(dashboardLinks.length).toBeGreaterThan(0)
    expect(dashboardLinks.every((link) => link.getAttribute('href') === '/dashboard')).toBe(true)
    expect(screen.queryByRole('link', { name: /^sign up$/i })).not.toBeInTheDocument()
  })
})
