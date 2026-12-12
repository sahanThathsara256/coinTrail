import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Category, Record as RecordModel, RecordDraft, User } from '../../api/generated'
import { renderWithProviders } from '../../test/render'
import { RecordDialog } from './RecordDialog'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const categories: Category[] = [
  { id: 'cat-food', name: 'Food', type: 'EXPENSE', isPredefined: true },
  { id: 'cat-transport', name: 'Transport', type: 'EXPENSE', isPredefined: true },
  { id: 'cat-salary', name: 'Salary', type: 'INCOME', isPredefined: true },
]

function foodCategory(): Category {
  const food = categories.find((category) => category.name === 'Food')

  if (!food) {
    throw new Error('Expected the Food category in the test fixtures.')
  }

  return food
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

function makeRecord(): RecordModel {
  return {
    id: 'rec-1',
    title: 'Lunch',
    description: null,
    notes: null,
    tags: [],
    amount: 1250,
    type: 'EXPENSE',
    date: '2026-12-09',
    category: foodCategory(),
    deletedAt: null,
    createdAt: '2026-12-09T10:00:00.000Z',
    updatedAt: '2026-12-09T10:00:00.000Z',
  }
}

interface MockOptions {
  categorize?: () => Response
  draft?: () => Response
}

function mockApi({ categorize, draft }: MockOptions = {}) {
  return vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'

      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ data: { user: makeUser() } })
      }

      if (url.endsWith('/api/ai/categorize') && method === 'POST') {
        return categorize ? categorize() : jsonResponse({ data: { suggestion: null } })
      }

      if (url.endsWith('/api/ai/draft') && method === 'POST') {
        if (!draft) {
          throw new Error('Unexpected draft request.')
        }

        return draft()
      }

      throw new Error(`Unexpected request: ${method} ${url}`)
    }),
  )
}

function categorizeCalls(): Array<Parameters<typeof fetch>> {
  return vi
    .mocked(fetch)
    .mock.calls.filter((call) => String(call[0]).endsWith('/api/ai/categorize'))
}

function categorizeBody(callIndex: number): Record<string, unknown> {
  const body = categorizeCalls()[callIndex]?.[1]?.body

  if (typeof body !== 'string') {
    throw new Error('Expected the categorize request to have a JSON body.')
  }

  return JSON.parse(body) as Record<string, unknown>
}

function renderDialog(record: RecordModel | null = null) {
  return renderWithProviders(
    <RecordDialog
      open
      record={record}
      categories={categories}
      currency="USD"
      isSaving={false}
      error={null}
      onClose={vi.fn()}
      onSubmit={vi.fn()}
    />,
    { route: '/records' },
  )
}

const aiSuggestion = () =>
  jsonResponse({
    data: { suggestion: { categoryId: 'cat-food', categoryName: 'Food', source: 'AI' } },
  })

const keywordSuggestion = () =>
  jsonResponse({
    data: { suggestion: { categoryId: 'cat-food', categoryName: 'Food', source: 'KEYWORD' } },
  })

describe('RecordDialog category suggestion', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('asks for a suggestion while typing and uses it after confirmation', async () => {
    mockApi({ categorize: aiSuggestion })
    renderDialog()

    fireEvent.change(screen.getByLabelText(/^Title/), {
      target: { value: 'Coffee with Sam' },
    })

    expect(await screen.findByText('AI suggests Food.')).toBeInTheDocument()

    expect(categorizeBody(0)).toMatchObject({
      title: 'Coffee with Sam',
      description: null,
      type: 'EXPENSE',
    })

    fireEvent.click(screen.getByRole('button', { name: 'Use the Food suggestion' }))

    // The closed select now shows the suggested category.
    expect(screen.getByText('Food')).toBeInTheDocument()
    expect(screen.queryByText('AI suggests Food.')).not.toBeInTheDocument()
    expect(categorizeCalls()).toHaveLength(1)
  })

  it('labels a keyword suggestion without saying AI', async () => {
    mockApi({ categorize: keywordSuggestion })
    renderDialog()

    fireEvent.change(screen.getByLabelText(/^Title/), {
      target: { value: 'Coffee with Sam' },
    })

    expect(await screen.findByText('Suggested category: Food.')).toBeInTheDocument()
  })

  it('does not ask again for the same text after the suggestion is dismissed', async () => {
    mockApi({ categorize: aiSuggestion })
    renderDialog()

    const title = screen.getByLabelText(/^Title/)
    fireEvent.change(title, { target: { value: 'Coffee with Sam' } })
    expect(await screen.findByText('AI suggests Food.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss the category suggestion' }))
    expect(screen.queryByText('AI suggests Food.')).not.toBeInTheDocument()

    // Retyping the same text must not ask again; the suggestion stays dismissed.
    fireEvent.change(title, { target: { value: '' } })
    fireEvent.change(title, { target: { value: 'Coffee with Sam' } })

    await waitFor(() => {
      expect(categorizeCalls()).toHaveLength(1)
    })
    expect(screen.queryByText(/suggest/i)).not.toBeInTheDocument()
  })

  it('shows nothing when there is no suggestion', async () => {
    mockApi()
    renderDialog()

    fireEvent.change(screen.getByLabelText(/^Title/), {
      target: { value: 'Mystery item 42' },
    })

    await waitFor(() => {
      expect(categorizeCalls()).toHaveLength(1)
    })
    expect(screen.queryByText(/suggest/i)).not.toBeInTheDocument()
  })

  it('keeps the form working when the suggestion request fails', async () => {
    mockApi({
      categorize: () => jsonResponse({ error: { code: 'AI_BUSY', message: 'AI is busy.' } }, 503),
    })
    renderDialog()

    fireEvent.change(screen.getByLabelText(/^Title/), {
      target: { value: 'Coffee with Sam' },
    })

    await waitFor(() => {
      expect(categorizeCalls()).toHaveLength(1)
    })
    expect(screen.queryByText(/suggest/i)).not.toBeInTheDocument()
    expect(screen.getByLabelText(/^Category/)).toBeEnabled()
  })

  it('does not suggest for an existing record that already has a category', async () => {
    mockApi()
    renderDialog(makeRecord())

    fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: 'Team lunch' } })

    expect(categorizeCalls()).toHaveLength(0)
    expect(screen.queryByText(/suggest/i)).not.toBeInTheDocument()
  })
})

describe('RecordDialog sentence tab', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function draftResponse(overrides: Partial<RecordDraft> = {}): Response {
    return jsonResponse({
      data: {
        draft: {
          title: 'Coffee',
          amount: 35000,
          type: 'EXPENSE',
          date: '2026-12-12',
          categoryId: 'cat-food',
          categoryName: 'Food',
          ...overrides,
        },
      },
    })
  }

  async function draftFromSentence() {
    fireEvent.click(await screen.findByRole('tab', { name: 'Type a sentence' }))
    fireEvent.change(await screen.findByLabelText('Describe your record'), {
      target: { value: 'Coffee 350 yesterday' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Draft record' }))
  }

  it('pre-fills the form with the confirmed draft', async () => {
    mockApi({ draft: draftResponse })
    renderDialog()

    await draftFromSentence()

    expect(await screen.findByLabelText(/^Title/)).toHaveValue('Coffee')
    expect(screen.getByLabelText(/^Amount/)).toHaveValue('350.00')
    expect(screen.getByLabelText(/^Date/)).toHaveValue('2026-12-12')
    expect(screen.getByText('Food')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Form' })).toHaveAttribute('aria-selected', 'true')
  })

  it('pre-fills without a category when the draft has none', async () => {
    mockApi({
      draft: () => draftResponse({ categoryId: null, categoryName: null }),
    })
    renderDialog()

    await draftFromSentence()

    expect(await screen.findByLabelText(/^Title/)).toHaveValue('Coffee')
    // The closed category select shows nothing when no category was resolved.
    expect(screen.queryByText('Food')).not.toBeInTheDocument()
  })

  it('shows the busy message and stays on the sentence tab', async () => {
    mockApi({
      draft: () =>
        jsonResponse({ error: { code: 'AI_BUSY', message: 'AI is busy, try again later.' } }, 503),
    })
    renderDialog()

    await draftFromSentence()

    expect(await screen.findByText('AI is busy, try again later.')).toBeInTheDocument()
    expect(screen.getByLabelText('Describe your record')).toBeInTheDocument()
    expect(screen.queryByLabelText(/^Title/)).not.toBeInTheDocument()
  })

  it('sends the typed sentence to the draft endpoint', async () => {
    mockApi({ draft: draftResponse })
    renderDialog()

    await draftFromSentence()

    const call = vi
      .mocked(fetch)
      .mock.calls.find((item) => String(item[0]).endsWith('/api/ai/draft'))

    expect(call?.[1]).toMatchObject({ method: 'POST' })
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ sentence: 'Coffee 350 yesterday' })
  })
})
