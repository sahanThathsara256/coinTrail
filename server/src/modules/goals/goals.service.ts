import type { Goal } from '../../generated/prisma/client.js'
import { formatDateOnly, parseDateOnly } from '../../shared/date-only.js'
import { NotFoundError } from '../../shared/errors.js'
import { prisma } from '../../shared/prisma.js'
import type { GoalInput, GoalResponse } from './goals.schema.js'

export function toGoalResponse(goal: Goal): GoalResponse {
  return {
    id: goal.id,
    name: goal.name,
    targetAmount: goal.targetAmount,
    savedAmount: goal.savedAmount,
    remaining: goal.targetAmount - goal.savedAmount,
    percent:
      goal.targetAmount > 0 ? Math.round((goal.savedAmount / goal.targetAmount) * 1000) / 10 : 0,
    targetDate: goal.targetDate ? formatDateOnly(goal.targetDate) : null,
    createdAt: goal.createdAt.toISOString(),
    updatedAt: goal.updatedAt.toISOString(),
  }
}

function goalData(input: GoalInput) {
  const targetDate =
    input.targetDate === undefined
      ? undefined
      : input.targetDate === null
        ? null
        : parseDateOnly(input.targetDate)

  return {
    name: input.name,
    targetAmount: input.targetAmount,
    ...(input.savedAmount !== undefined ? { savedAmount: input.savedAmount } : {}),
    ...(targetDate !== undefined ? { targetDate } : {}),
  }
}

export async function listGoals(userId: string): Promise<GoalResponse[]> {
  const goals = await prisma.goal.findMany({
    where: { userId },
    orderBy: { createdAt: 'asc' },
  })

  return goals.map(toGoalResponse)
}

export async function createGoal(userId: string, input: GoalInput): Promise<GoalResponse> {
  const goal = await prisma.goal.create({
    data: { userId, ...goalData(input) },
  })

  return toGoalResponse(goal)
}

export async function updateGoal(
  userId: string,
  goalId: string,
  input: GoalInput,
): Promise<GoalResponse> {
  const existing = await prisma.goal.findFirst({ where: { id: goalId, userId } })

  if (!existing) {
    throw new NotFoundError('This goal does not exist.', 'GOAL_NOT_FOUND')
  }

  const goal = await prisma.goal.update({
    where: { id: existing.id },
    data: goalData(input),
  })

  return toGoalResponse(goal)
}

export async function deleteGoal(userId: string, goalId: string): Promise<void> {
  const result = await prisma.goal.deleteMany({ where: { id: goalId, userId } })

  if (result.count === 0) {
    throw new NotFoundError('This goal does not exist.', 'GOAL_NOT_FOUND')
  }
}
