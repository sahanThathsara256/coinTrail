import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import type { RecurringRule } from '../../api/generated'
import { ApiError } from '../../shared/api'
import { Money } from '../../shared/Money'
import { useAuth } from '../auth/use-auth'
import { confirmRecurring, listRecurring, skipRecurring } from './recurring.api'
import { frequencyLabels } from './recurring.labels'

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

export function DueRecurringDialog() {
  const location = useLocation()
  const { user } = useAuth()
  const currency = user?.currency ?? 'USD'
  const today = todayDateOnly()
  const queryClient = useQueryClient()
  const [dismissed, setDismissed] = useState(false)

  const recurringQuery = useQuery({
    queryKey: ['recurring', today],
    queryFn: async () => (await listRecurring(today)).data,
    refetchInterval: 5 * 60_000,
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['recurring'] })
    void queryClient.invalidateQueries({ queryKey: ['records'] })
    void queryClient.invalidateQueries({ queryKey: ['budgets'] })
    void queryClient.invalidateQueries({ queryKey: ['alerts'] })
  }

  const confirmMutation = useMutation({
    mutationFn: (rule: RecurringRule) => confirmRecurring(rule.id, today),
    onSuccess: invalidate,
  })

  const skipMutation = useMutation({
    mutationFn: (rule: RecurringRule) => skipRecurring(rule.id, today),
    onSuccess: invalidate,
  })

  const due = recurringQuery.data?.rules.filter((rule) => rule.isDue) ?? []
  const open = !dismissed && location.pathname !== '/recurring' && due.length > 0
  const error = confirmMutation.error ?? skipMutation.error

  return (
    <Dialog open={open} onClose={() => setDismissed(true)} fullWidth maxWidth="sm">
      <DialogTitle>
        <Typography variant="h3" component="span">
          Recurring expenses due
        </Typography>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {error ? (
            <Alert severity="error" role="alert">
              {error instanceof ApiError ? error.message : 'Something went wrong. Try again.'}
            </Alert>
          ) : null}

          <Typography color="text.secondary">
            Confirm each one to add it as an expense, or skip it to move it to the next due date
            without creating a record.
          </Typography>

          {due.map((rule) => {
            const isConfirming =
              confirmMutation.isPending && confirmMutation.variables?.id === rule.id
            const isSkipping = skipMutation.isPending && skipMutation.variables?.id === rule.id

            return (
              <Paper key={rule.id} variant="outlined" sx={{ p: 2 }}>
                <Stack spacing={1.5}>
                  <Stack
                    direction="row"
                    spacing={2}
                    sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
                  >
                    <Box>
                      <Typography variant="subtitle1">{rule.title}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {rule.category.name} · {frequencyLabels[rule.frequency]} · due{' '}
                        {formatDate(rule.nextDueDate)}
                      </Typography>
                    </Box>
                    <Money
                      minorUnits={rule.amount}
                      currency={currency}
                      showSign={false}
                      component="span"
                    />
                  </Stack>
                  <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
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
                  </Stack>
                </Stack>
              </Paper>
            )
          })}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setDismissed(true)}>Later</Button>
      </DialogActions>
    </Dialog>
  )
}
