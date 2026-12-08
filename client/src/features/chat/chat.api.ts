import type { ChatInput, PostApiChatResponse } from '../../api/generated'
import { apiRequest } from '../../shared/api'

export function askChat(input: ChatInput): Promise<PostApiChatResponse> {
  return apiRequest('/api/chat', { method: 'POST', body: input })
}
