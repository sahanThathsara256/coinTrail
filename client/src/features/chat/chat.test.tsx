import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { User } from '../../api/generated'
import App from '../../App'
import { renderWithProviders } from '../../test/render'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1',
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    currency: 'USD',
    currencyChosenAt: '2026-01-01T00:00:00.000Z',
    themePreference: 'SYSTEM',
    aiEnabled: true,
    receiptScanningEnabled: true,
    chatInsightsEnabled: true,
    budgetAlertPreference: 'BOTH',
    hasPassword: true,
    emailVerifiedAt: '2026-01-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function mockApi(user: User, chatResponse: () => Response) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const method = init?.method ?? 'GET'

    if (url.endsWith('/api/auth/me')) {
      return jsonResponse({ data: { user } })
    }

    if (url.endsWith('/api/chat') && method === 'POST') {
      return chatResponse()
    }

    if (url.endsWith('/api/alerts')) {
      return jsonResponse({ data: { alerts: [], unreadCount: 0 } })
    }

    if (url.includes('/api/recurring')) {
      return jsonResponse({
        data: { today: '2026-12-09', rules: [], dueCount: 0, subscriptionMonthlyTotal: 0 },
      })
    }

    throw new Error(`Unexpected request: ${method} ${url}`)
  })

  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('chat', () => {
  it('asks a question for the chosen period and shows the answer', async () => {
    const fetchMock = mockApi(makeUser(), () =>
      jsonResponse({
        data: {
          answer: 'You spent $12.50 on Food this month.',
          toolsUsed: ['spending_by_category'],
          period: { from: '2026-12-01', to: '2026-12-31' },
        },
      }),
    )

    renderWithProviders(<App />, { route: '/chat' })

    expect(await screen.findByRole('heading', { name: 'Ask about your money' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'What were my biggest expenses?' }))

    expect(await screen.findByText('You spent $12.50 on Food this month.')).toBeInTheDocument()

    const chatCall = fetchMock.mock.calls.find((call) => String(call[0]).endsWith('/api/chat'))
    const body = JSON.parse(String(chatCall?.[1]?.body)) as Record<string, unknown>

    expect(chatCall?.[1]).toMatchObject({ method: 'POST' })
    expect(body).toMatchObject({
      question: 'What were my biggest expenses?',
      history: [],
    })
    expect(body.from).toEqual(expect.any(String))
    expect(body.to).toEqual(expect.any(String))
  })

  it('keeps the conversation history for follow-up questions', async () => {
    let callCount = 0
    mockApi(makeUser(), () => {
      callCount += 1

      return jsonResponse({
        data: {
          answer: callCount === 1 ? 'Your coffee total was $4.50.' : 'Last month it was $6.00.',
          toolsUsed: ['search_records'],
          period: { from: null, to: null },
        },
      })
    })

    renderWithProviders(<App />, { route: '/chat?period=ALL_TIME' })

    const input = await screen.findByLabelText('Your question')
    fireEvent.change(input, { target: { value: 'What did I spend on coffee?' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }))

    expect(await screen.findByText('Your coffee total was $4.50.')).toBeInTheDocument()

    fireEvent.change(input, { target: { value: 'And last month?' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }))

    expect(await screen.findByText('Last month it was $6.00.')).toBeInTheDocument()

    const calls = vi
      .mocked(fetch)
      .mock.calls.filter((call) => String(call[0]).endsWith('/api/chat'))
    const secondBody = JSON.parse(String(calls[1]?.[1]?.body)) as {
      history: Array<{ role: string; content: string }>
    }

    expect(secondBody.history).toEqual([
      { role: 'USER', content: 'What did I spend on coffee?' },
      { role: 'ASSISTANT', content: 'Your coffee total was $4.50.' },
    ])
  })

  it('shows the busy message in the info colour when AI is unavailable', async () => {
    mockApi(makeUser(), () =>
      jsonResponse({ error: { code: 'AI_BUSY', message: 'AI is busy, try again later.' } }, 503),
    )

    renderWithProviders(<App />, { route: '/chat' })

    const input = await screen.findByLabelText('Your question')
    fireEvent.change(input, { target: { value: 'How much did I spend?' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }))

    expect(await screen.findByText('AI is busy, try again later.')).toBeInTheDocument()
  })

  it('disables the input when chat is turned off in settings', async () => {
    mockApi(makeUser({ chatInsightsEnabled: false }), () => jsonResponse({}))

    renderWithProviders(<App />, { route: '/chat' })

    expect(await screen.findByText(/chat is turned off/i)).toBeInTheDocument()
    expect(screen.getByLabelText('Your question')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled()
  })
})
