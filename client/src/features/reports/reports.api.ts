import type { GetApiReportsResponse } from '../../api/generated'
import { apiDownload, apiRequest } from '../../shared/api'

function queryString(from?: string, to?: string): string {
  if (!from || !to) {
    return ''
  }

  const params = new URLSearchParams({ from, to })
  return `?${params.toString()}`
}

export function getReport(from?: string, to?: string): Promise<GetApiReportsResponse> {
  return apiRequest(`/api/reports${queryString(from, to)}`)
}

export function downloadReport(from?: string, to?: string): Promise<Blob> {
  return apiDownload(`/api/reports/pdf${queryString(from, to)}`)
}
