import type {
  CategorizeInput,
  DeleteApiRecordsByIdResponse,
  DraftRecordInput,
  GetApiRecordsData,
  GetApiRecordsResponse,
  PatchApiRecordsByIdResponse,
  PostApiAiCategorizeResponse,
  PostApiAiDraftResponse,
  PostApiRecordsByIdRestoreResponse,
  PostApiRecordsResponse,
  RecordInput,
} from '../../api/generated'
import { apiRequest } from '../../shared/api'

export type RecordFilters = NonNullable<GetApiRecordsData['query']>

function queryString(filters: RecordFilters): string {
  const params = new URLSearchParams()

  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value))
    }
  }

  const query = params.toString()
  return query ? `?${query}` : ''
}

export function listRecords(filters: RecordFilters): Promise<GetApiRecordsResponse> {
  return apiRequest(`/api/records${queryString(filters)}`)
}

export function createRecord(input: RecordInput): Promise<PostApiRecordsResponse> {
  return apiRequest('/api/records', { method: 'POST', body: input })
}

export function updateRecord(id: string, input: RecordInput): Promise<PatchApiRecordsByIdResponse> {
  return apiRequest(`/api/records/${id}`, { method: 'PATCH', body: input })
}

export function deleteRecord(id: string): Promise<DeleteApiRecordsByIdResponse> {
  return apiRequest(`/api/records/${id}`, { method: 'DELETE' })
}

export function restoreRecord(id: string): Promise<PostApiRecordsByIdRestoreResponse> {
  return apiRequest(`/api/records/${id}/restore`, { method: 'POST' })
}

export function suggestCategory(input: CategorizeInput): Promise<PostApiAiCategorizeResponse> {
  return apiRequest('/api/ai/categorize', { method: 'POST', body: input })
}

export function draftRecord(input: DraftRecordInput): Promise<PostApiAiDraftResponse> {
  return apiRequest('/api/ai/draft', { method: 'POST', body: input })
}
