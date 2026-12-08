import type {
  DeleteApiRecurringByIdResponse,
  GetApiRecurringResponse,
  PatchApiRecurringByIdResponse,
  PostApiRecurringByIdConfirmResponse,
  PostApiRecurringByIdSkipResponse,
  PostApiRecurringResponse,
  RecurringRuleInput,
} from '../../api/generated'
import { apiRequest } from '../../shared/api'

export function listRecurring(today?: string): Promise<GetApiRecurringResponse> {
  const query = today ? `?today=${encodeURIComponent(today)}` : ''
  return apiRequest(`/api/recurring${query}`)
}

export function createRecurring(input: RecurringRuleInput): Promise<PostApiRecurringResponse> {
  return apiRequest('/api/recurring', { method: 'POST', body: input })
}

export function updateRecurring(
  id: string,
  input: RecurringRuleInput,
): Promise<PatchApiRecurringByIdResponse> {
  return apiRequest(`/api/recurring/${id}`, { method: 'PATCH', body: input })
}

export function deleteRecurring(id: string): Promise<DeleteApiRecurringByIdResponse> {
  return apiRequest(`/api/recurring/${id}`, { method: 'DELETE' })
}

export function confirmRecurring(
  id: string,
  today: string,
): Promise<PostApiRecurringByIdConfirmResponse> {
  return apiRequest(`/api/recurring/${id}/confirm`, { method: 'POST', body: { today } })
}

export function skipRecurring(
  id: string,
  today: string,
): Promise<PostApiRecurringByIdSkipResponse> {
  return apiRequest(`/api/recurring/${id}/skip`, { method: 'POST', body: { today } })
}
