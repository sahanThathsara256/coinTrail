import type {
  BudgetAlertPreference,
  BudgetPeriod,
  DeleteApiBudgetsCategoriesByCategoryIdResponse,
  DeleteApiBudgetsOverallResponse,
  GetApiBudgetsResponse,
  PutApiBudgetsCategoriesByCategoryIdResponse,
  PutApiBudgetsOverallResponse,
  PutApiBudgetsPeriodResponse,
  PutApiBudgetsPreferencesResponse,
} from '../../api/generated'
import { apiRequest } from '../../shared/api'

export function getBudgets(today?: string): Promise<GetApiBudgetsResponse> {
  const query = today ? `?today=${encodeURIComponent(today)}` : ''
  return apiRequest(`/api/budgets${query}`)
}

export function setBudgetPeriod(period: BudgetPeriod): Promise<PutApiBudgetsPeriodResponse> {
  return apiRequest('/api/budgets/period', { method: 'PUT', body: { period } })
}

export function setOverallBudget(amount: number): Promise<PutApiBudgetsOverallResponse> {
  return apiRequest('/api/budgets/overall', { method: 'PUT', body: { amount } })
}

export function deleteOverallBudget(): Promise<DeleteApiBudgetsOverallResponse> {
  return apiRequest('/api/budgets/overall', { method: 'DELETE' })
}

export function setCategoryBudget(
  categoryId: string,
  amount: number,
): Promise<PutApiBudgetsCategoriesByCategoryIdResponse> {
  return apiRequest(`/api/budgets/categories/${categoryId}`, { method: 'PUT', body: { amount } })
}

export function deleteCategoryBudget(
  categoryId: string,
): Promise<DeleteApiBudgetsCategoriesByCategoryIdResponse> {
  return apiRequest(`/api/budgets/categories/${categoryId}`, { method: 'DELETE' })
}

export function setBudgetAlertPreference(
  preference: BudgetAlertPreference,
): Promise<PutApiBudgetsPreferencesResponse> {
  return apiRequest('/api/budgets/preferences', { method: 'PUT', body: { preference } })
}
