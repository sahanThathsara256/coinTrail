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

describe('delete account', () => {
  it('deletes the account once the email is confirmed', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)

      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ data: { user: signedInUser } })
      }

      if (url.endsWith('/api/auth/delete-account')) {
        return jsonResponse({ data: { message: 'Your account has been deleted.' } })
      }

      throw new Error(`Unexpected request: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    renderWithProviders(<App />, { route: '/delete-account' })

    const emailField = await screen.findByLabelText(/email/i)
    const deleteButton = screen.getByRole('button', { name: /delete my account/i })
    expect(deleteButton).toBeDisabled()

    fireEvent.change(emailField, { target: { value: 'someone-else@example.com' } })
    expect(deleteButton).toBeDisabled()

    fireEvent.change(emailField, { target: { value: 'ada@example.com' } })
    expect(deleteButton).toBeEnabled()
    fireEvent.click(deleteButton)

    expect(await screen.findByRole('heading', { name: /account deleted/i })).toBeInTheDocument()
    expect(screen.getByText(/all of your data have been deleted/i)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/auth/delete-account'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ email: 'ada@example.com' }),
      }),
    )

    fireEvent.click(screen.getByRole('button', { name: /go to sign in/i }))
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
  })

  it('sends signed-out visitors to sign in', async () => {
    renderWithProviders(<App />, { route: '/delete-account' })

    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
  })
})
