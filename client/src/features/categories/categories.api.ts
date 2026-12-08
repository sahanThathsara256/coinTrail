import type {
  CategoryInput,
  CategoryUpdateInput,
  DeleteApiCategoriesByIdResponse,
  GetApiCategoriesResponse,
  PatchApiCategoriesByIdResponse,
  PostApiCategoriesResponse,
} from '../../api/generated'
import { apiRequest } from '../../shared/api'

export function listCategories(): Promise<GetApiCategoriesResponse> {
  return apiRequest('/api/categories')
}

export function createCategory(input: CategoryInput): Promise<PostApiCategoriesResponse> {
  return apiRequest('/api/categories', { method: 'POST', body: input })
}

export function updateCategory(
  id: string,
  input: CategoryUpdateInput,
): Promise<PatchApiCategoriesByIdResponse> {
  return apiRequest(`/api/categories/${id}`, { method: 'PATCH', body: input })
}

export function deleteCategory(id: string): Promise<DeleteApiCategoriesByIdResponse> {
  return apiRequest(`/api/categories/${id}`, { method: 'DELETE' })
}
