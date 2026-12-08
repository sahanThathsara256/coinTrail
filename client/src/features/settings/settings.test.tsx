import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Category, User } from '../../api/generated'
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
    currencyChosenAt: null,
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
  categories?: Category[]
}

function mockApi({ user = makeUser(), categories = [] }: MockOptions = {}) {
  let currentUser = user
  let currentCategories = [...categories]

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const method = init?.method ?? 'GET'
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {}

    if (url.endsWith('/api/auth/me')) {
      return jsonResponse({ data: { user: currentUser } })
    }

    if (url.endsWith('/api/auth/settings') && method === 'PATCH') {
      currentUser = { ...currentUser, ...body }
      return jsonResponse({ data: { user: currentUser } })
    }

    if (url.endsWith('/api/auth/currency') && method === 'PUT') {
      currentUser = {
        ...currentUser,
        currency: String(body.currency),
        currencyChosenAt: '2026-12-08T00:00:00.000Z',
      }
      return jsonResponse({ data: { user: currentUser } })
    }

    if (url.endsWith('/api/budgets/preferences') && method === 'PUT') {
      currentUser = {
        ...currentUser,
        budgetAlertPreference: body.preference as User['budgetAlertPreference'],
      }
      return jsonResponse({ data: { message: 'Budget alert preferences updated.' } })
    }

    if (url.endsWith('/api/categories') && method === 'GET') {
      return jsonResponse({ data: { categories: currentCategories } })
    }

    if (url.endsWith('/api/categories') && method === 'POST') {
      const category: Category = {
        id: `category-${currentCategories.length + 1}`,
        name: String(body.name),
        type: body.type as Category['type'],
        isPredefined: false,
      }
      currentCategories = [...currentCategories, category]
      return jsonResponse({ data: { category } }, 201)
    }

    if (/\/api\/categories\/[^/]+$/.test(url) && method === 'PATCH') {
      const id = url.split('/').pop()
      const category = currentCategories.find((item) => item.id === id)

      if (!category) {
        return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Category not found.' } }, 404)
      }

      const updated = { ...category, name: String(body.name) }
      currentCategories = currentCategories.map((item) => (item.id === id ? updated : item))
      return jsonResponse({ data: { category: updated } })
    }

    if (/\/api\/categories\/[^/]+$/.test(url) && method === 'DELETE') {
      const id = url.split('/').pop()
      currentCategories = currentCategories.filter((item) => item.id !== id)
      return jsonResponse({ data: { message: 'Category deleted.' } })
    }

    if (url.endsWith('/api/alerts')) {
      return jsonResponse({ data: { alerts: [], unreadCount: 0 } })
    }

    if (url.includes('/api/recurring')) {
      return jsonResponse({
        data: { today: '2026-12-08', rules: [], dueCount: 0, subscriptionMonthlyTotal: 0 },
      })
    }

    throw new Error(`Unexpected request: ${method} ${url}`)
  })

  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const foodCategory: Category = {
  id: 'category-food',
  name: 'Food',
  type: 'EXPENSE',
  isPredefined: true,
}

describe('settings', () => {
  it('chooses the currency once, saves the theme, and saves alert levels', async () => {
    const fetchMock = mockApi()

    renderWithProviders(<App />, { route: '/settings' })

    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument()

    const currency = await screen.findByLabelText('Currency')
    fireEvent.mouseDown(currency)
    fireEvent.click(await screen.findByRole('option', { name: /EUR/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save currency' }))

    expect(await screen.findByText(/your currency has been set/i)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/auth/currency'),
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ currency: 'EUR' }),
      }),
    )
    expect(screen.queryByRole('button', { name: 'Save currency' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Dark' }))
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/auth/settings'),
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ themePreference: 'DARK' }),
        }),
      ),
    )

    fireEvent.click(screen.getByRole('button', { name: 'At 100% only' }))
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/budgets/preferences'),
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify({ preference: 'HUNDRED' }),
        }),
      ),
    )
  })

  it('turns AI features off and disables the individual switches', async () => {
    const fetchMock = mockApi()

    renderWithProviders(<App />, { route: '/settings' })

    const master = await screen.findByRole('switch', { name: 'Use AI features' })
    fireEvent.click(master)

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/auth/settings'),
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ aiEnabled: false }),
        }),
      ),
    )

    expect(await screen.findByRole('switch', { name: 'Receipt scanning' })).toBeDisabled()
    expect(screen.getByRole('switch', { name: 'Chat and insights' })).toBeDisabled()
  })

  it('adds, renames, and deletes custom categories', async () => {
    const fetchMock = mockApi({ categories: [foodCategory] })

    renderWithProviders(<App />, { route: '/settings' })

    expect(await screen.findByText('Food')).toBeInTheDocument()
    expect(screen.getAllByText('Predefined')).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'Add category' }))
    let dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: 'Coffee' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add category' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByText('Coffee')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/categories'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ name: 'Coffee', type: 'EXPENSE' }),
      }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Rename Coffee' }))
    dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: 'Café' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save name' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByText('Café')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/categories/category-2'),
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ name: 'Café' }),
      }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Delete Café' }))
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/categories/category-2'),
        expect.objectContaining({ method: 'DELETE' }),
      ),
    )
    await waitFor(() => expect(screen.queryByText('Café')).not.toBeInTheDocument())
    expect(screen.getByText('Food')).toBeInTheDocument()
  })
})
