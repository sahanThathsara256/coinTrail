import type {
  GetApiAlertsResponse,
  PostApiAlertsByIdReadResponse,
  PostApiAlertsReadAllResponse,
} from '../../api/generated'
import { apiRequest } from '../../shared/api'

export function getAlerts(): Promise<GetApiAlertsResponse> {
  return apiRequest('/api/alerts')
}

export function markAlertRead(id: string): Promise<PostApiAlertsByIdReadResponse> {
  return apiRequest(`/api/alerts/${id}/read`, { method: 'POST' })
}

export function markAllAlertsRead(): Promise<PostApiAlertsReadAllResponse> {
  return apiRequest('/api/alerts/read-all', { method: 'POST' })
}
