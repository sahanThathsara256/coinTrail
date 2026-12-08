import AddOutlinedIcon from '@mui/icons-material/AddOutlined'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import SavingsOutlinedIcon from '@mui/icons-material/SavingsOutlined'
import {
  Alert,
  Box,
  Button,
  IconButton,
  LinearProgress,
  Paper,
  Skeleton,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { Budget, BudgetPeriod, BudgetScope, Category } from '../../api/generated'
import { ApiError } from '../../shared/api'
import { AppShell } from '../../shared/AppShell'
import { Money } from '../../shared/Money'
import { useAuth } from '../auth/use-auth'
import { listCategories } from '../categories/categories.api'
import { BudgetDialog } from './BudgetDialog'
import {
  deleteCategoryBudget,
  deleteOverallBudget,
  getBudgets,
  setBudgetPeriod,
  setCategoryBudget,
  setOverallBudget,
} from './budgets.api'

const periodLabels: Record<BudgetPeriod, string> = {
  WEEKLY: 'Weekly',
  MONTHLY: 'Monthly',
  YEARLY: 'Yearly',
}

function todayDateOnly(): string {
  const now = new Date()
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 10)
}

function progressColor(percent: number): 'primary' | 'warning' | 'error' {
  if (percent >= 100) {
    return 'error'
  }

  if (percent >= 80) {
    return 'warning'
  }

  return 'primary'
}

interface BudgetDialogState {
  scope: BudgetScope
  budget: Budget | null
}

export function BudgetsPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const currency = user?.currency ?? 'USD'
  const today = todayDateOnly()

  const [dialog, setDialog] = useState<BudgetDialogState | null>(null)

  const budgetsQuery = useQuery({
    queryKey: ['budgets', today],
    queryFn: async () => (await getBudgets(today)).data,
  })

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await listCategories()).data.categories,
    staleTime: 5 * 60_000,
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['budgets'] })
    void queryClient.invalidateQueries({ queryKey: ['alerts'] })
  }

  const periodMutation = useMutation({
    mutationFn: setBudgetPeriod,
    onSuccess: invalidate,
  })

  const saveMutation = useMutation({
    mutationFn: (input: { scope: BudgetScope; categoryId?: string; amount: number }) =>
      input.scope === 'OVERALL'
        ? setOverallBudget(input.amount)
        : setCategoryBudget(input.categoryId ?? '', input.amount),
    onSuccess: () => {
      invalidate()
      setDialog(null)
    },
  })

  const deleteOverallMutation = useMutation({
    mutationFn: deleteOverallBudget,
    onSuccess: invalidate,
  })

  const deleteCategoryMutation = useMutation({
    mutationFn: deleteCategoryBudget,
    onSuccess: invalidate,
  })

  const summary = budgetsQuery.data
  const categories = categoriesQuery.data ?? []
  const budgets = summary?.budgets ?? []
  const overallBudget = budgets.find((budget) => budget.scope === 'OVERALL') ?? null
  const categoryBudgets = budgets.filter((budget) => budget.scope === 'CATEGORY')
  const expenseCategories = categories.filter((category) => category.type === 'EXPENSE')
  const budgetedCategoryIds = new Set(
    categoryBudgets.map((budget) => budget.category?.id).filter(Boolean),
  )
  const availableCategories = expenseCategories.filter(
    (category: Category) => !budgetedCategoryIds.has(category.id),
  )

  const openDialog = (next: BudgetDialogState) => {
    saveMutation.reset()
    setDialog(next)
  }

  const closeDialog = () => {
    if (saveMutation.isPending) {
      return
    }

    setDialog(null)
  }

  const handlePeriodChange = (next: BudgetPeriod | null) => {
    if (next && next !== summary?.budgetPeriod) {
      periodMutation.mutate(next)
    }
  }

  return (
    <AppShell title="Budgets">
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ mb: 3, justifyContent: 'space-between', alignItems: { sm: 'center' } }}
      >
        <Box>
          <Typography color="text.secondary">
            Budgets follow the shared budget period. Changing it converts every amount.
          </Typography>
          {summary ? (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Current period: {summary.period.start} to {summary.period.end}
            </Typography>
          ) : null}
        </Box>
        <ToggleButtonGroup
          exclusive
          value={summary?.budgetPeriod ?? 'MONTHLY'}
          onChange={(_event, next: BudgetPeriod | null) => handlePeriodChange(next)}
          aria-label="Budget period"
        >
          {(Object.keys(periodLabels) as BudgetPeriod[]).map((period) => (
            <ToggleButton key={period} value={period}>
              {periodLabels[period]}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Stack>

      {periodMutation.isError ? (
        <Alert severity="error" sx={{ mb: 3 }}>
          {periodMutation.error instanceof ApiError
            ? periodMutation.error.message
            : 'Could not change the budget period.'}
        </Alert>
      ) : null}

      {deleteOverallMutation.isError || deleteCategoryMutation.isError ? (
        <Alert severity="error" sx={{ mb: 3 }}>
          Could not delete the budget. Try again.
        </Alert>
      ) : null}

      {budgetsQuery.isPending ? (
        <Stack spacing={2}>
          <Skeleton variant="rounded" height={160} />
          <Skeleton variant="rounded" height={100} />
          <Skeleton variant="rounded" height={100} />
        </Stack>
      ) : budgetsQuery.isError ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void budgetsQuery.refetch()}>
              Try again
            </Button>
          }
        >
          {budgetsQuery.error instanceof ApiError
            ? budgetsQuery.error.message
            : 'Could not load your budgets.'}
        </Alert>
      ) : (
        <>
          <Paper sx={{ p: { xs: 3, sm: 4 }, mb: 4 }}>
            {overallBudget ? (
              <Stack spacing={2}>
                <Stack
                  direction="row"
                  spacing={2}
                  sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
                >
                  <Box>
                    <Typography variant="h3" component="h2">
                      Overall budget
                    </Typography>
                    <Typography color="text.secondary">
                      Every expense in the current period counts toward this budget.
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={0.5}>
                    <Tooltip title="Edit">
                      <IconButton
                        aria-label="Edit overall budget"
                        onClick={() => openDialog({ scope: 'OVERALL', budget: overallBudget })}
                      >
                        <EditOutlinedIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton
                        aria-label="Delete overall budget"
                        onClick={() => deleteOverallMutation.mutate()}
                        disabled={deleteOverallMutation.isPending}
                      >
                        <DeleteOutlinedIcon />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                </Stack>

                <Stack direction="row" spacing={3} sx={{ flexWrap: 'wrap' }}>
                  <Box>
                    <Typography variant="body2" color="text.secondary">
                      Spent
                    </Typography>
                    <Money
                      minorUnits={overallBudget.spent}
                      currency={currency}
                      showSign={false}
                      variant="h4"
                    />
                  </Box>
                  <Box>
                    <Typography variant="body2" color="text.secondary">
                      Budget
                    </Typography>
                    <Money
                      minorUnits={overallBudget.amount}
                      currency={currency}
                      showSign={false}
                      variant="h4"
                    />
                  </Box>
                  <Box>
                    <Typography variant="body2" color="text.secondary">
                      Remaining
                    </Typography>
                    <Money
                      minorUnits={overallBudget.remaining}
                      currency={currency}
                      showSign={false}
                      variant="h4"
                    />
                  </Box>
                </Stack>

                <Box>
                  <LinearProgress
                    variant="determinate"
                    value={Math.min(overallBudget.percent, 100)}
                    color={progressColor(overallBudget.percent)}
                    sx={{ height: 10, borderRadius: 5 }}
                  />
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    {overallBudget.percent}% used
                  </Typography>
                </Box>
              </Stack>
            ) : (
              <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
                <Typography variant="h3" component="h2">
                  No overall budget yet
                </Typography>
                <Typography color="text.secondary">
                  Set one budget for all expenses in the current period.
                </Typography>
                <Button
                  variant="contained"
                  onClick={() => openDialog({ scope: 'OVERALL', budget: null })}
                >
                  Set overall budget
                </Button>
              </Stack>
            )}
          </Paper>

          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ mb: 2, justifyContent: 'space-between', alignItems: { sm: 'center' } }}
          >
            <Typography variant="h3" component="h2">
              Category budgets
            </Typography>
            <Button
              variant="outlined"
              startIcon={<AddOutlinedIcon />}
              onClick={() => openDialog({ scope: 'CATEGORY', budget: null })}
              disabled={availableCategories.length === 0}
            >
              Add category budget
            </Button>
          </Stack>

          {categoryBudgets.length === 0 ? (
            <Paper sx={{ p: { xs: 4, sm: 6 }, textAlign: 'center' }}>
              <SavingsOutlinedIcon sx={{ fontSize: 40, color: 'text.secondary' }} />
              <Typography variant="h3" component="h3" sx={{ mt: 1 }}>
                No category budgets yet
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 1 }}>
                Add a budget for a spending category to track it separately.
              </Typography>
            </Paper>
          ) : (
            <Stack spacing={1.5}>
              {categoryBudgets.map((budget) => (
                <Paper key={budget.id} sx={{ p: 2.5 }}>
                  <Stack spacing={1.5}>
                    <Stack
                      direction="row"
                      spacing={2}
                      sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
                    >
                      <Box>
                        <Typography variant="subtitle1">
                          {budget.category?.name ?? 'Category'}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          <Money
                            minorUnits={budget.spent}
                            currency={currency}
                            showSign={false}
                            component="span"
                          />{' '}
                          of{' '}
                          <Money
                            minorUnits={budget.amount}
                            currency={currency}
                            showSign={false}
                            component="span"
                          />
                        </Typography>
                      </Box>
                      <Stack direction="row" spacing={0.5}>
                        <Tooltip title="Edit">
                          <IconButton
                            aria-label={`Edit ${budget.category?.name ?? 'category'} budget`}
                            onClick={() => openDialog({ scope: 'CATEGORY', budget })}
                          >
                            <EditOutlinedIcon />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton
                            aria-label={`Delete ${budget.category?.name ?? 'category'} budget`}
                            onClick={() => {
                              if (budget.category) {
                                deleteCategoryMutation.mutate(budget.category.id)
                              }
                            }}
                            disabled={deleteCategoryMutation.isPending}
                          >
                            <DeleteOutlinedIcon />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </Stack>

                    <Box>
                      <LinearProgress
                        variant="determinate"
                        value={Math.min(budget.percent, 100)}
                        color={progressColor(budget.percent)}
                        sx={{ height: 8, borderRadius: 4 }}
                      />
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        {budget.percent}% used ·{' '}
                        <Money
                          minorUnits={budget.remaining}
                          currency={currency}
                          showSign={false}
                          component="span"
                        />{' '}
                        left
                      </Typography>
                    </Box>
                  </Stack>
                </Paper>
              ))}
            </Stack>
          )}
        </>
      )}

      <BudgetDialog
        open={Boolean(dialog)}
        scope={dialog?.scope ?? 'OVERALL'}
        budget={dialog?.budget ?? null}
        categories={dialog?.budget ? expenseCategories : availableCategories}
        currency={currency}
        isSaving={saveMutation.isPending}
        error={saveMutation.error}
        onClose={closeDialog}
        onSubmit={(input) => saveMutation.mutate(input)}
      />
    </AppShell>
  )
}
