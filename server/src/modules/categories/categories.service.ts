import type { Category, RecordType } from '../../generated/prisma/client.js'
import { ConflictError, ForbiddenError, NotFoundError } from '../../shared/errors.js'
import { prisma } from '../../shared/prisma.js'
import type { CategoryInput, CategoryResponse, CategoryUpdateInput } from './categories.schema.js'

export const DEFAULT_CATEGORIES: ReadonlyArray<{ name: string; type: RecordType }> = [
  { name: 'Food', type: 'EXPENSE' },
  { name: 'Transport', type: 'EXPENSE' },
  { name: 'Bills', type: 'EXPENSE' },
  { name: 'Shopping', type: 'EXPENSE' },
  { name: 'Health', type: 'EXPENSE' },
  { name: 'Entertainment', type: 'EXPENSE' },
  { name: 'Education', type: 'EXPENSE' },
  { name: 'Rent', type: 'EXPENSE' },
  { name: 'Subscriptions', type: 'EXPENSE' },
  { name: 'Savings', type: 'EXPENSE' },
  { name: 'Other', type: 'EXPENSE' },
  { name: 'Salary', type: 'INCOME' },
  { name: 'Freelance', type: 'INCOME' },
  { name: 'Gift', type: 'INCOME' },
  { name: 'Other', type: 'INCOME' },
]

export function toCategoryResponse(category: Category): CategoryResponse {
  return {
    id: category.id,
    name: category.name,
    type: category.type,
    isPredefined: category.isPredefined,
  }
}

/**
 * Every user owns a copy of the predefined categories, so category rows stay user-scoped.
 * `skipDuplicates` makes this safe to call on every list or create request.
 */
export async function ensureDefaultCategories(userId: string): Promise<void> {
  await prisma.category.createMany({
    data: DEFAULT_CATEGORIES.map((category) => ({
      userId,
      name: category.name,
      type: category.type,
      isPredefined: true,
    })),
    skipDuplicates: true,
  })
}

export async function listCategories(userId: string): Promise<CategoryResponse[]> {
  await ensureDefaultCategories(userId)

  const categories = await prisma.category.findMany({
    where: { userId },
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
  })

  return categories.map(toCategoryResponse)
}

export async function createCategory(
  userId: string,
  input: CategoryInput,
): Promise<CategoryResponse> {
  await ensureDefaultCategories(userId)

  const duplicate = await prisma.category.findFirst({
    where: { userId, type: input.type, name: input.name },
  })

  if (duplicate) {
    throw new ConflictError(
      'A category with this name already exists for this type.',
      'CATEGORY_EXISTS',
    )
  }

  const category = await prisma.category.create({
    data: { userId, name: input.name, type: input.type, isPredefined: false },
  })

  return toCategoryResponse(category)
}

async function findOwnedCategory(userId: string, categoryId: string): Promise<Category> {
  const category = await prisma.category.findUnique({ where: { id: categoryId } })

  if (!category || category.userId !== userId) {
    throw new NotFoundError('Category not found.', 'CATEGORY_NOT_FOUND')
  }

  if (category.isPredefined) {
    throw new ForbiddenError('Predefined categories cannot be changed.', 'PREDEFINED_CATEGORY')
  }

  return category
}

export async function updateCategory(
  userId: string,
  categoryId: string,
  input: CategoryUpdateInput,
): Promise<CategoryResponse> {
  const category = await findOwnedCategory(userId, categoryId)

  const duplicate = await prisma.category.findFirst({
    where: {
      userId,
      type: category.type,
      name: input.name,
      id: { not: category.id },
    },
  })

  if (duplicate) {
    throw new ConflictError(
      'A category with this name already exists for this type.',
      'CATEGORY_EXISTS',
    )
  }

  const updated = await prisma.category.update({
    where: { id: category.id },
    data: { name: input.name },
  })

  return toCategoryResponse(updated)
}

export async function deleteCategory(userId: string, categoryId: string): Promise<void> {
  const category = await findOwnedCategory(userId, categoryId)

  const [recordCount, recurringCount] = await Promise.all([
    prisma.record.count({ where: { userId, categoryId: category.id } }),
    prisma.recurringRule.count({ where: { userId, categoryId: category.id } }),
  ])

  if (recordCount > 0 || recurringCount > 0) {
    throw new ConflictError(
      'Move or delete the records and recurring rules that use this category first.',
      'CATEGORY_IN_USE',
    )
  }

  // Budgets that use the category cascade with it.
  await prisma.category.delete({ where: { id: category.id } })
}
