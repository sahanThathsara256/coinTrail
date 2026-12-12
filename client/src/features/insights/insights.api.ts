import type { InsightsInput, PostApiAiInsightsResponse } from '../../api/generated'
import { apiRequest } from '../../shared/api'

export function generateInsights(input: InsightsInput): Promise<PostApiAiInsightsResponse> {
  return apiRequest('/api/ai/insights', { method: 'POST', body: input })
}
