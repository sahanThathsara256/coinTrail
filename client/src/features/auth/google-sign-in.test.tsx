import { act, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App'
import { renderWithProviders } from '../../test/render'

const signedInUser = {
  id: 'user-1',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  emailVerifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
}

type GoogleInitializeOptions = {
  client_id: string
  callback: (response: { credential: string }) => void
}

const google = {
  initialize: vi.fn<(options: GoogleInitializeOptions) => void>(),
  renderButton: vi.fn(),
  disableAutoSelect: vi.fn(),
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

describe('Google sign-in', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'test-google-client-id')
    window.google = { accounts: { id: google } }
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    delete window.google
  })

  it('signs in with a Google credential and opens the dashboard', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)

      if (url.endsWith('/api/auth/me')) {
        return signedOut()
      }

      if (url.endsWith('/api/auth/google')) {
        return jsonResponse({ data: { user: signedInUser } })
      }

      throw new Error(`Unexpected request: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    renderWithProviders(<App />, { route: '/sign-in' })

    await waitFor(() => expect(google.initialize).toHaveBeenCalledTimes(1))
    expect(google.initialize.mock.calls[0]?.[0]?.client_id).toBe('test-google-client-id')
    expect(google.renderButton).toHaveBeenCalled()

    // Let the initial session check settle before simulating Google's callback.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    const options = google.initialize.mock.calls[0]?.[0]
    expect(options).toBeDefined()

    act(() => {
      options?.callback({ credential: 'google-credential-value' })
    })

    expect(await screen.findByRole('heading', { name: /welcome, ada/i })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/auth/google'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ credential: 'google-credential-value' }),
      }),
    )
  })

  it('hides Google sign-in when no client ID is configured', async () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '')

    renderWithProviders(<App />, { route: '/sign-in' })

    await screen.findByRole('heading', { name: /welcome back/i })
    expect(screen.queryByLabelText(/continue with google/i)).not.toBeInTheDocument()
    expect(google.initialize).not.toHaveBeenCalled()
  })
})
