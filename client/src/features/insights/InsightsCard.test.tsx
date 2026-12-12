import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { User } from '../../api/generated'
import { renderWithProviders } from '../../test/render'
import { InsightsCard } from './InsightsCard'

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

interface MockOptions {
  user?: User
  insights?: () => Response
}

function mockApi({ user = makeUser(), insights }: MockOptions = {}) {
  return vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'

      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ data: { user } })
      }

      if (url.endsWith('/api/ai/insights') && method === 'POST') {
        if (!insights) {
          throw new Error('Unexpected insights request.')
        }

        return insights()
      }

      throw new Error(`Unexpected request: ${method} ${url}`)
    }),
  )
}

function insightsCalls(): Array<Parameters<typeof fetch>> {
  return vi.mocked(fetch).mock.calls.filter((call) => String(call[0]).endsWith('/api/ai/insights'))
}

function insightsBody(callIndex = 0): Record<string, unknown> {
  const body = insightsCalls()[callIndex]?.[1]?.body

  if (typeof body !== 'string') {
    throw new Error('Expected the insights request to have a JSON body.')
  }

  return JSON.parse(body) as Record<string, unknown>
}

/** Renders the card and waits for the signed-in user, so the button is usable. */
async function renderReadyCard(from: string | null, to: string | null) {
  renderWithProviders(<InsightsCard from={from} to={to} />)
  const button = screen.getByRole('button', { name: 'Generate insights' })
  await waitFor(() => expect(button).toBeEnabled())

  return button
}

async function loadOnly(): Promise<void> {
  renderWithProviders(<InsightsCard from="2026-12-01" to="2026-12-13" />)
  await waitFor(() =>
    expect(
      vi.mocked(fetch).mock.calls.some((call) => String(call[0]).endsWith('/api/auth/me')),
    ).toBe(true),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('InsightsCard', () => {
  it('sends the chosen period and shows the summary', async () => {
    mockApi({
      insights: () =>
        jsonResponse({
          data: {
            insight: {
              summary: 'You spent $12.50 on Food.',
              period: { from: '2026-12-01', to: '2026-12-13' },
            },
          },
        }),
    })
    const button = await renderReadyCard('2026-12-01', '2026-12-13')

    fireEvent.click(button)

    expect(await screen.findByText('You spent $12.50 on Food.')).toBeInTheDocument()
    expect(insightsBody()).toEqual({ from: '2026-12-01', to: '2026-12-13' })
  })

  it('sends no dates for the All time period', async () => {
    mockApi({
      insights: () =>
        jsonResponse({
          data: {
            insight: { summary: 'All records.', period: { from: null, to: null } },
          },
        }),
    })
    const button = await renderReadyCard(null, null)

    fireEvent.click(button)

    expect(await screen.findByText('All records.')).toBeInTheDocument()
    expect(insightsBody()).toEqual({})
  })

  it('keeps the busy message in the info colour', async () => {
    mockApi({
      insights: () =>
        jsonResponse({ error: { code: 'AI_BUSY', message: 'AI is busy, try again later.' } }, 503),
    })
    const button = await renderReadyCard('2026-12-01', '2026-12-13')

    fireEvent.click(button)

    const alert = (await screen.findByText('AI is busy, try again later.')).closest(
      '.MuiAlert-root',
    )
    expect(alert).not.toBeNull()
    expect(alert).toHaveClass('MuiAlert-colorInfo')
  })

  it('shows the limit message in the warning colour with a Settings link', async () => {
    mockApi({
      insights: () =>
        jsonResponse(
          {
            error: {
              code: 'AI_LIMIT_REACHED',
              message: 'You reached the daily AI limit. Try again tomorrow.',
            },
          },
          429,
        ),
    })
    const button = await renderReadyCard('2026-12-01', '2026-12-13')

    fireEvent.click(button)

    const alert = (
      await screen.findByText('You reached the daily AI limit. Try again tomorrow.')
    ).closest('.MuiAlert-root')
    expect(alert).not.toBeNull()
    expect(alert).toHaveClass('MuiAlert-colorWarning')
    expect(
      within(alert as HTMLElement).getByRole('link', { name: 'Open Settings' }),
    ).toBeInTheDocument()
  })

  it('warns and disables the button when AI is turned off', async () => {
    mockApi({ user: makeUser({ aiEnabled: false }) })
    await loadOnly()

    expect(screen.getByRole('alert')).toHaveTextContent('Insights are turned off.')
    expect(screen.getByRole('button', { name: 'Generate insights' })).toBeDisabled()
  })

  it('warns and disables the button when chat and insights are turned off', async () => {
    mockApi({ user: makeUser({ chatInsightsEnabled: false }) })
    await loadOnly()

    expect(screen.getByRole('alert')).toHaveTextContent('Insights are turned off.')
    expect(screen.getByRole('button', { name: 'Generate insights' })).toBeDisabled()
  })

  it('generates again after a failure', async () => {
    let succeed = false
    mockApi({
      insights: () =>
        succeed
          ? jsonResponse({
              data: {
                insight: {
                  summary: 'You spent $12.50 on Food.',
                  period: { from: '2026-12-01', to: '2026-12-13' },
                },
              },
            })
          : jsonResponse(
              { error: { code: 'AI_BUSY', message: 'AI is busy, try again later.' } },
              503,
            ),
    })
    const button = await renderReadyCard('2026-12-01', '2026-12-13')

    fireEvent.click(button)
    expect(await screen.findByText('AI is busy, try again later.')).toBeInTheDocument()

    succeed = true
    fireEvent.click(screen.getByRole('button', { name: 'Generate insights' }))
    expect(await screen.findByText('You spent $12.50 on Food.')).toBeInTheDocument()
    expect(screen.queryByText('AI is busy, try again later.')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Generate again' })).toBeEnabled()
  })
})
