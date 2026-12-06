import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from '../../App'
import { renderWithProviders } from '../../test/render'

const signedInUser = {
  id: 'user-1',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  emailVerifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function signedOut(): Response {
  return jsonResponse({ error: { code: 'UNAUTHENTICATED', message: 'Sign in to continue.' } }, 401)
}

describe('auth pages', () => {
  it('signs in and opens the dashboard', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)

        if (url.endsWith('/api/auth/me')) {
          return signedOut()
        }

        if (url.endsWith('/api/auth/sign-in')) {
          return jsonResponse({ data: { user: signedInUser } })
        }

        throw new Error(`Unexpected request: ${url}`)
      }),
    )

    renderWithProviders(<App />, { route: '/sign-in' })

    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'ada@example.com' },
    })
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'analytical-engine' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }))

    expect(await screen.findByRole('heading', { name: /welcome, ada/i })).toBeInTheDocument()
    expect(screen.getByText(/ada@example.com/i)).toBeInTheDocument()
  })

  it('asks the user to verify their email when sign-in is blocked', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)

        if (url.endsWith('/api/auth/me')) {
          return signedOut()
        }

        if (url.endsWith('/api/auth/sign-in')) {
          return jsonResponse(
            {
              error: {
                code: 'EMAIL_NOT_VERIFIED',
                message: 'Verify your email before signing in.',
              },
            },
            403,
          )
        }

        throw new Error(`Unexpected request: ${url}`)
      }),
    )

    renderWithProviders(<App />, { route: '/sign-in' })

    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'ada@example.com' },
    })
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'analytical-engine' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/verify your email/i)
    expect(screen.getByRole('button', { name: /resend verification email/i })).toBeInTheDocument()
  })

  it('shows the check-your-inbox state after signing up', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)

        if (url.endsWith('/api/auth/me')) {
          return signedOut()
        }

        if (url.endsWith('/api/auth/sign-up')) {
          return jsonResponse(
            { data: { message: 'Check your email to verify your account, then sign in.' } },
            201,
          )
        }

        throw new Error(`Unexpected request: ${url}`)
      }),
    )

    renderWithProviders(<App />, { route: '/sign-up' })

    fireEvent.change(screen.getByLabelText(/^name/i), { target: { value: 'Ada Lovelace' } })
    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'ada@example.com' },
    })
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'analytical-engine' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^sign up$/i }))

    expect(await screen.findByRole('heading', { name: /check your inbox/i })).toBeInTheDocument()
    expect(screen.getByText(/ada@example.com/i)).toBeInTheDocument()
  })

  it('confirms a successful email verification', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)

        if (url.endsWith('/api/auth/me')) {
          return signedOut()
        }

        if (url.endsWith('/api/auth/verify-email')) {
          return jsonResponse({ data: { message: 'Email verified. You can sign in now.' } })
        }

        throw new Error(`Unexpected request: ${url}`)
      }),
    )

    renderWithProviders(<App />, { route: '/verify-email?token=abcdefghijklmnopqrstuvwxyz' })

    expect(await screen.findByText(/your email is verified/i)).toBeInTheDocument()
  })

  it('sends signed-out visitors from the dashboard to sign in', async () => {
    renderWithProviders(<App />, { route: '/dashboard' })

    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /welcome, /i })).not.toBeInTheDocument()
  })

  it('signs out from the dashboard and returns to the landing page', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)

        if (url.endsWith('/api/auth/me')) {
          return jsonResponse({ data: { user: signedInUser } })
        }

        if (url.endsWith('/api/auth/sign-out')) {
          return jsonResponse({ data: { message: 'Signed out.' } })
        }

        throw new Error(`Unexpected request: ${url}`)
      }),
    )

    renderWithProviders(<App />, { route: '/dashboard' })

    const signOutButtons = await screen.findAllByRole('button', { name: /sign out/i })
    fireEvent.click(signOutButtons[0]!)

    expect(
      await screen.findByRole('heading', { level: 1, name: /know where every coin goes/i }),
    ).toBeInTheDocument()
    expect((await screen.findAllByRole('link', { name: /sign up/i })).length).toBeGreaterThan(0)
  })
})
