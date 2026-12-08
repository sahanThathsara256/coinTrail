import AddOutlinedIcon from '@mui/icons-material/AddOutlined'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined'
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  LinearProgress,
  Paper,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { Goal, GoalInput } from '../../api/generated'
import { ApiError } from '../../shared/api'
import { AppShell } from '../../shared/AppShell'
import { Money } from '../../shared/Money'
import { useAuth } from '../auth/use-auth'
import { GoalDialog } from './GoalDialog'
import { createGoal, deleteGoal, listGoals, updateGoal } from './goals.api'

function formatDate(date: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00.000Z`))
}

export function GoalsPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const currency = user?.currency ?? 'USD'

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Goal | null>(null)

  const goalsQuery = useQuery({
    queryKey: ['goals'],
    queryFn: async () => (await listGoals()).data.goals,
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['goals'] })
  }

  const saveMutation = useMutation({
    mutationFn: ({ id, input }: { id?: string; input: GoalInput }) =>
      id ? updateGoal(id, input) : createGoal(input),
    onSuccess: () => {
      invalidate()
      setDialogOpen(false)
      setEditing(null)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (goal: Goal) => deleteGoal(goal.id),
    onSuccess: invalidate,
  })

  const goals = goalsQuery.data ?? []

  const openCreate = () => {
    saveMutation.reset()
    setEditing(null)
    setDialogOpen(true)
  }

  const openEdit = (goal: Goal) => {
    saveMutation.reset()
    setEditing(goal)
    setDialogOpen(true)
  }

  const closeDialog = () => {
    if (saveMutation.isPending) {
      return
    }

    setDialogOpen(false)
    setEditing(null)
  }

  return (
    <AppShell title="Goals">
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ mb: 3, justifyContent: 'space-between', alignItems: { sm: 'center' } }}
      >
        <Typography color="text.secondary">
          Set a target, update how much you have saved, and watch the progress.
        </Typography>
        <Button variant="contained" startIcon={<AddOutlinedIcon />} onClick={openCreate}>
          Add goal
        </Button>
      </Stack>

      {deleteMutation.isError ? (
        <Alert severity="error" sx={{ mb: 3 }}>
          Could not delete the goal. Try again.
        </Alert>
      ) : null}

      {goalsQuery.isPending ? (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' },
            gap: 2,
          }}
        >
          {[0, 1].map((item) => (
            <Skeleton key={item} variant="rounded" height={220} />
          ))}
        </Box>
      ) : goalsQuery.isError ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void goalsQuery.refetch()}>
              Try again
            </Button>
          }
        >
          {goalsQuery.error instanceof ApiError
            ? goalsQuery.error.message
            : 'Could not load your goals.'}
        </Alert>
      ) : goals.length === 0 ? (
        <Paper sx={{ p: { xs: 4, sm: 6 }, textAlign: 'center' }}>
          <FlagOutlinedIcon sx={{ fontSize: 40, color: 'text.secondary' }} />
          <Typography variant="h3" component="h2" sx={{ mt: 1 }}>
            No savings goals yet
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1 }}>
            Create a goal such as a laptop fund or an emergency fund.
          </Typography>
          <Button variant="contained" onClick={openCreate} sx={{ mt: 3 }}>
            Add your first goal
          </Button>
        </Paper>
      ) : (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' },
            gap: 2,
          }}
        >
          {goals.map((goal) => {
            const reached = goal.percent >= 100

            return (
              <Paper key={goal.id} sx={{ p: { xs: 2.5, sm: 3 } }}>
                <Stack spacing={2}>
                  <Stack
                    direction="row"
                    spacing={2}
                    sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
                  >
                    <Box>
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <Typography variant="h3" component="h2">
                          {goal.name}
                        </Typography>
                        {reached ? <Chip label="Reached" color="success" size="small" /> : null}
                      </Stack>
                      {goal.targetDate ? (
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                          Target date {formatDate(goal.targetDate)}
                        </Typography>
                      ) : null}
                    </Box>
                    <Stack direction="row" spacing={0.5}>
                      <Tooltip title="Edit">
                        <IconButton aria-label={`Edit ${goal.name}`} onClick={() => openEdit(goal)}>
                          <EditOutlinedIcon />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton
                          aria-label={`Delete ${goal.name}`}
                          onClick={() => deleteMutation.mutate(goal)}
                          disabled={deleteMutation.isPending}
                        >
                          <DeleteOutlinedIcon />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </Stack>

                  <Stack direction="row" spacing={3} sx={{ flexWrap: 'wrap' }}>
                    <Box>
                      <Typography variant="body2" color="text.secondary">
                        Saved
                      </Typography>
                      <Money
                        minorUnits={goal.savedAmount}
                        currency={currency}
                        showSign={false}
                        variant="h4"
                      />
                    </Box>
                    <Box>
                      <Typography variant="body2" color="text.secondary">
                        Target
                      </Typography>
                      <Money
                        minorUnits={goal.targetAmount}
                        currency={currency}
                        showSign={false}
                        variant="h4"
                      />
                    </Box>
                    <Box>
                      <Typography variant="body2" color="text.secondary">
                        {goal.remaining > 0 ? 'Remaining' : 'Over target'}
                      </Typography>
                      <Money
                        minorUnits={Math.abs(goal.remaining)}
                        currency={currency}
                        showSign={false}
                        variant="h4"
                      />
                    </Box>
                  </Stack>

                  <Box>
                    <LinearProgress
                      variant="determinate"
                      value={Math.min(goal.percent, 100)}
                      color={reached ? 'success' : 'primary'}
                      sx={{ height: 10, borderRadius: 5 }}
                    />
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                      {goal.percent}% saved
                    </Typography>
                  </Box>
                </Stack>
              </Paper>
            )
          })}
        </Box>
      )}

      <GoalDialog
        open={dialogOpen}
        goal={editing}
        currency={currency}
        isSaving={saveMutation.isPending}
        error={saveMutation.error}
        onClose={closeDialog}
        onSubmit={(input) => saveMutation.mutate({ id: editing?.id, input })}
      />
    </AppShell>
  )
}
