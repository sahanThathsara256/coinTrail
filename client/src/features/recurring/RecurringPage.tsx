import AddOutlinedIcon from '@mui/icons-material/AddOutlined'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import RepeatOutlinedIcon from '@mui/icons-material/RepeatOutlined'
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  Paper,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { RecurringRule, RecurringRuleInput } from '../../api/generated'
import { ApiError } from '../../shared/api'
import { AppShell } from '../../shared/AppShell'
import { Money } from '../../shared/Money'
import { useAuth } from '../auth/use-auth'
import { listCategories } from '../categories/categories.api'
import { RecurringDialog } from './RecurringDialog'
import { frequencyLabels } from './recurring.labels'
import {
  confirmRecurring,
  createRecurring,
  deleteRecurring,
  listRecurring,
  skipRecurring,
  updateRecurring,
} from './recurring.api'

function todayDateOnly(): string {
  const now = new Date()
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 10)
}

function formatDate(date: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00.000Z`))
}

export function RecurringPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const currency = user?.currency ?? 'USD'
  const today = todayDateOnly()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<RecurringRule | null>(null)

  const recurringQuery = useQuery({
    queryKey: ['recurring', today],
    queryFn: async () => (await listRecurring(today)).data,
  })

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await listCategories()).data.categories,
    staleTime: 5 * 60_000,
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['recurring'] })
  }

  const invalidateAfterRecord = () => {
    invalidate()
    void queryClient.invalidateQueries({ queryKey: ['records'] })
    void queryClient.invalidateQueries({ queryKey: ['budgets'] })
    void queryClient.invalidateQueries({ queryKey: ['alerts'] })
  }

  const saveMutation = useMutation({
    mutationFn: ({ id, input }: { id?: string; input: RecurringRuleInput }) =>
      id ? updateRecurring(id, input) : createRecurring(input),
    onSuccess: () => {
      invalidate()
      setDialogOpen(false)
      setEditing(null)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (rule: RecurringRule) => deleteRecurring(rule.id),
    onSuccess: invalidate,
  })

  const confirmMutation = useMutation({
    mutationFn: (rule: RecurringRule) => confirmRecurring(rule.id, today),
    onSuccess: invalidateAfterRecord,
  })

  const skipMutation = useMutation({
    mutationFn: (rule: RecurringRule) => skipRecurring(rule.id, today),
    onSuccess: invalidate,
  })

  const summary = recurringQuery.data
  const rules = summary?.rules ?? []
  const expenseCategories = (categoriesQuery.data ?? []).filter(
    (category) => category.type === 'EXPENSE',
  )
  const dueRules = rules.filter((rule) => rule.isDue)
  const subscriptions = rules.filter((rule) => rule.isSubscription)

  const openCreate = () => {
    saveMutation.reset()
    setEditing(null)
    setDialogOpen(true)
  }

  const openEdit = (rule: RecurringRule) => {
    saveMutation.reset()
    setEditing(rule)
    setDialogOpen(true)
  }

  const closeDialog = () => {
    if (saveMutation.isPending) {
      return
    }

    setDialogOpen(false)
    setEditing(null)
  }

  const actionError = confirmMutation.error ?? skipMutation.error

  return (
    <AppShell title="Recurring & subscriptions">
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ mb: 3, justifyContent: 'space-between', alignItems: { sm: 'center' } }}
      >
        <Typography color="text.secondary">
          Set expenses to repeat weekly, monthly, or yearly. Nothing is added until you confirm a
          due item.
        </Typography>
        <Button variant="contained" startIcon={<AddOutlinedIcon />} onClick={openCreate}>
          Add recurring expense
        </Button>
      </Stack>

      {actionError ? (
        <Alert severity="error" sx={{ mb: 3 }}>
          {actionError instanceof ApiError
            ? actionError.message
            : 'Could not update the recurring expense. Try again.'}
        </Alert>
      ) : null}

      {deleteMutation.isError ? (
        <Alert severity="error" sx={{ mb: 3 }}>
          Could not delete the recurring expense. Try again.
        </Alert>
      ) : null}

      {recurringQuery.isPending ? (
        <Stack spacing={2}>
          <Skeleton variant="rounded" height={120} />
          <Skeleton variant="rounded" height={120} />
        </Stack>
      ) : recurringQuery.isError ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void recurringQuery.refetch()}>
              Try again
            </Button>
          }
        >
          {recurringQuery.error instanceof ApiError
            ? recurringQuery.error.message
            : 'Could not load your recurring expenses.'}
        </Alert>
      ) : (
        <>
          <Paper sx={{ p: { xs: 3, sm: 4 }, mb: 4 }}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={2}
              sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
            >
              <Box>
                <Typography variant="h3" component="h2">
                  Subscription tracker
                </Typography>
                <Typography color="text.secondary">
                  {subscriptions.length === 0
                    ? 'Mark a recurring expense as a subscription to track its monthly cost.'
                    : `${subscriptions.length} subscription${subscriptions.length === 1 ? '' : 's'} converted to a monthly cost.`}
                </Typography>
              </Box>
              <Box sx={{ textAlign: { xs: 'left', sm: 'right' } }}>
                <Typography variant="body2" color="text.secondary">
                  Monthly total
                </Typography>
                <Money
                  minorUnits={summary?.subscriptionMonthlyTotal ?? 0}
                  currency={currency}
                  showSign={false}
                  variant="h4"
                />
              </Box>
            </Stack>
          </Paper>

          {dueRules.length > 0 ? (
            <Alert severity="info" sx={{ mb: 3 }}>
              {dueRules.length} recurring expense{dueRules.length === 1 ? ' is' : 's are'} due.
              Confirm or skip {dueRules.length === 1 ? 'it' : 'them'} below.
            </Alert>
          ) : null}

          {rules.length === 0 ? (
            <Paper sx={{ p: { xs: 4, sm: 6 }, textAlign: 'center' }}>
              <RepeatOutlinedIcon sx={{ fontSize: 40, color: 'text.secondary' }} />
              <Typography variant="h3" component="h2" sx={{ mt: 1 }}>
                No recurring expenses yet
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 1 }}>
                Add rent, bills, or a subscription and confirm it when it is due.
              </Typography>
              <Button variant="contained" onClick={openCreate} sx={{ mt: 3 }}>
                Add your first recurring expense
              </Button>
            </Paper>
          ) : (
            <Stack spacing={1.5}>
              {rules.map((rule) => {
                const isConfirming =
                  confirmMutation.isPending && confirmMutation.variables?.id === rule.id
                const isSkipping = skipMutation.isPending && skipMutation.variables?.id === rule.id

                return (
                  <Paper key={rule.id} sx={{ p: 2.5 }}>
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      spacing={2}
                      sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
                    >
                      <Box>
                        <Stack
                          direction="row"
                          spacing={1}
                          sx={{ alignItems: 'center', flexWrap: 'wrap' }}
                        >
                          <Typography variant="subtitle1">{rule.title}</Typography>
                          {rule.isDue ? <Chip label="Due" color="warning" size="small" /> : null}
                          {rule.isSubscription ? (
                            <Chip label="Subscription" size="small" variant="outlined" />
                          ) : null}
                        </Stack>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                          {rule.category.name} · {frequencyLabels[rule.frequency]} · next due{' '}
                          {formatDate(rule.nextDueDate)}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          <Money
                            minorUnits={rule.amount}
                            currency={currency}
                            showSign={false}
                            component="span"
                          />
                          {rule.frequency === 'MONTHLY' ? (
                            ' each month'
                          ) : (
                            <>
                              {' '}
                              · about{' '}
                              <Money
                                minorUnits={rule.monthlyAmount}
                                currency={currency}
                                showSign={false}
                                component="span"
                              />{' '}
                              a month
                            </>
                          )}
                        </Typography>
                      </Box>

                      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                        {rule.isDue ? (
                          <>
                            <Button
                              size="small"
                              onClick={() => skipMutation.mutate(rule)}
                              disabled={isConfirming || isSkipping}
                            >
                              Skip
                            </Button>
                            <Button
                              size="small"
                              variant="contained"
                              onClick={() => confirmMutation.mutate(rule)}
                              disabled={isConfirming || isSkipping}
                            >
                              {isConfirming ? 'Confirming…' : 'Confirm'}
                            </Button>
                          </>
                        ) : null}
                        <Tooltip title="Edit">
                          <IconButton
                            aria-label={`Edit ${rule.title}`}
                            onClick={() => openEdit(rule)}
                          >
                            <EditOutlinedIcon />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton
                            aria-label={`Delete ${rule.title}`}
                            onClick={() => deleteMutation.mutate(rule)}
                            disabled={deleteMutation.isPending}
                          >
                            <DeleteOutlinedIcon />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </Stack>
                  </Paper>
                )
              })}
            </Stack>
          )}
        </>
      )}

      <RecurringDialog
        open={dialogOpen}
        rule={editing}
        categories={expenseCategories}
        currency={currency}
        isSaving={saveMutation.isPending}
        error={saveMutation.error}
        onClose={closeDialog}
        onSubmit={(input) => saveMutation.mutate({ id: editing?.id, input })}
      />
    </AppShell>
  )
}
