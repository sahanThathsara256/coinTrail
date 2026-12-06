import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiRequest } from './api'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function unauthorized(): Response {
  return jsonResponse({ error: { code: 'UNAUTHENTICATED', message: 'Sign in to continue.' } }, 401)
}

describe('apiRequest', () => {
  it('refreshes the session once and retries after a 401', async () => {
    let sessionAttempts = 0
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input)

      if (url === '/api/auth/refresh') {
        return new Response(null, { status: 204 })
      }

      sessionAttempts += 1
      if (sessionAttempts === 1) {
        return unauthorized()
      }

      return jsonResponse({ data: { user: { id: 'user-1' } } })
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(apiRequest('/api/auth/me')).resolves.toEqual({
      data: { user: { id: 'user-1' } },
    })
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/auth/me')
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/auth/refresh')
    expect(fetchMock.mock.calls[2]?.[0]).toBe('/api/auth/me')
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ credentials: 'include' })
  })

  it('shares one refresh request between concurrent 401 responses', async () => {
    let refreshCalls = 0
    const retried = new Set<string>()

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)

      if (url === '/api/auth/refresh') {
        refreshCalls += 1
        return new Response(null, { status: 204 })
      }

      if (!retried.has(url)) {
        retried.add(url)
        return unauthorized()
      }

      return jsonResponse({ data: { url } })
    })
    vi.stubGlobal('fetch', fetchMock)

    const [first, second] = await Promise.all([
      apiRequest('/api/records'),
      apiRequest('/api/budgets'),
    ])

    expect(first).toEqual({ data: { url: '/api/records' } })
    expect(second).toEqual({ data: { url: '/api/budgets' } })
    expect(refreshCalls).toBe(1)
  })

  it('does not refresh when the caller opts out', async () => {
    const fetchMock = vi.fn(async () => unauthorized())
    vi.stubGlobal('fetch', fetchMock)

    const request = apiRequest('/api/auth/sign-in', {
      method: 'POST',
      body: { email: 'ada@example.com', password: 'wrong-password' },
      refreshOnUnauthorized: false,
    })

    await expect(request).rejects.toBeInstanceOf(ApiError)
    await expect(request).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHENTICATED',
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('turns an error response into an ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(
          {
            error: {
              code: 'EMAIL_NOT_VERIFIED',
              message: 'Verify your email before signing in.',
            },
          },
          403,
        ),
      ),
    )

    await expect(apiRequest('/api/auth/me')).rejects.toMatchObject({
      name: 'ApiError',
      status: 403,
      code: 'EMAIL_NOT_VERIFIED',
      message: 'Verify your email before signing in.',
    })
  })
})
