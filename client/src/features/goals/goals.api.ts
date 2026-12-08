import type {
  DeleteApiGoalsByIdResponse,
  GetApiGoalsResponse,
  GoalInput,
  PatchApiGoalsByIdResponse,
  PostApiGoalsResponse,
} from '../../api/generated'
import { apiRequest } from '../../shared/api'

export function listGoals(): Promise<GetApiGoalsResponse> {
  return apiRequest('/api/goals')
}

export function createGoal(input: GoalInput): Promise<PostApiGoalsResponse> {
  return apiRequest('/api/goals', { method: 'POST', body: input })
}

export function updateGoal(id: string, input: GoalInput): Promise<PatchApiGoalsByIdResponse> {
  return apiRequest(`/api/goals/${id}`, { method: 'PATCH', body: input })
}

export function deleteGoal(id: string): Promise<DeleteApiGoalsByIdResponse> {
  return apiRequest(`/api/goals/${id}`, { method: 'DELETE' })
}
