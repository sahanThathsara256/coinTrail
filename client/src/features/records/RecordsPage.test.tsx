import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Category, Record as RecordModel, RecordWarning, User } from '../../api/generated'
import App from '../../App'
import { renderWithProviders } from '../../test/render'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function makeUser(): User {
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
  }
}

const categories: Category[] = [
  { id: 'cat-food', name: 'Food', type: 'EXPENSE', isPredefined: true },
  { id: 'cat-salary', name: 'Salary', type: 'INCOME', isPredefined: true },
]

const food: Category = categories[0] ?? {
  id: 'cat-food',
  name: 'Food',
  type: 'EXPENSE',
  isPredefined: true,
}

function makeRecord(): RecordModel {
  return {
    id: 'rec-1',
    title: 'Office coffee machine',
    description: null,
    notes: null,
    tags: [],
    amount: 5000,
    type: 'EXPENSE',
    date: '2026-12-09',
    category: food,
    deletedAt: null,
    createdAt: '2026-12-09T10:00:00.000Z',
    updatedAt: '2026-12-09T10:00:00.000Z',
  }
}

interface MockOptions {
  createWarnings?: RecordWarning[]
}

function mockApi({ createWarnings = [] }: MockOptions = {}) {
  return vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'

      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ data: { user: makeUser() } })
      }

      if (url.endsWith('/api/alerts')) {
        return jsonResponse({ data: { alerts: [], unreadCount: 0 } })
      }

      if (url.includes('/api/recurring')) {
        return jsonResponse({
          data: { today: '2026-12-10', rules: [], dueCount: 0, subscriptionMonthlyTotal: 0 },
        })
      }

      if (url.endsWith('/api/categories')) {
        return jsonResponse({ data: { categories } })
      }

      if (url.includes('/api/records') && method === 'GET') {
        return jsonResponse({ data: { records: [] } })
      }

      if (url.endsWith('/api/ai/categorize') && method === 'POST') {
        return jsonResponse({ data: { suggestion: null } })
      }

      if (url.endsWith('/api/records') && method === 'POST') {
        return jsonResponse({
          data: { record: makeRecord(), warnings: createWarnings },
        })
      }

      throw new Error(`Unexpected request: ${method} ${url}`)
    }),
  )
}

function createCallBodies(): Array<Record<string, unknown>> {
  return vi
    .mocked(fetch)
    .mock.calls.filter((call) => String(call[0]).endsWith('/api/records'))
    .filter((call) => call[1]?.method === 'POST')
    .map((call) => JSON.parse(String(call[1]?.body)) as Record<string, unknown>)
}

async function saveRecordFromDialog() {
  // The empty state also offers an "Add record" button; the header one comes first.
  const addButtons = await screen.findAllByRole('button', { name: 'Add record' })
  const addButton = addButtons[0]

  if (!addButton) {
    throw new Error('Expected an Add record button.')
  }

  fireEvent.click(addButton)

  // The page also has filter selects, so scope every query to the dialog.
  const dialog = await screen.findByRole('dialog')

  fireEvent.change(within(dialog).getByLabelText(/^Title/), {
    target: { value: 'Office coffee machine' },
  })
  fireEvent.change(within(dialog).getByLabelText(/^Amount/), { target: { value: '50' } })
  fireEvent.change(within(dialog).getByLabelText(/^Date/), { target: { value: '2026-12-09' } })

  fireEvent.mouseDown(within(dialog).getByLabelText(/^Category/))
  fireEvent.click(await screen.findByRole('option', { name: 'Food' }))

  fireEvent.click(within(dialog).getByRole('button', { name: 'Save record' }))

  await waitFor(() => {
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
}

describe('records page warnings', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the unusual spending and duplicate warnings after saving', async () => {
    mockApi({
      createWarnings: [
        { type: 'DUPLICATE', message: 'You may have already added this record.' },
        { type: 'UNUSUAL_SPENDING', message: 'More than 3 times your usual Food spending.' },
      ],
    })
    renderWithProviders(<App />, { route: '/records' })

    await saveRecordFromDialog()

    expect(await screen.findByText('You may have already added this record.')).toBeInTheDocument()
    expect(screen.getByText('More than 3 times your usual Food spending.')).toBeInTheDocument()

    expect(createCallBodies()[0]).toMatchObject({
      title: 'Office coffee machine',
      amount: 5000,
      type: 'EXPENSE',
      date: '2026-12-09',
    })
  })

  it('shows no warning alert when the record saved without warnings', async () => {
    mockApi()
    renderWithProviders(<App />, { route: '/records' })

    await saveRecordFromDialog()

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
