import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { useState, type FormEvent } from 'react'
import type { Goal, GoalInput } from '../../api/generated'
import { ApiError } from '../../shared/api'
import { currencyFractionDigits, formatMoneyInput, parseMoney } from '../../shared/parse-money'

interface GoalDialogProps {
  open: boolean
  goal: Goal | null
  currency: string
  isSaving: boolean
  error: unknown
  onClose: () => void
  onSubmit: (input: GoalInput) => void
}

interface GoalFormProps {
  goal: Goal | null
  currency: string
  isSaving: boolean
  error: unknown
  onCancel: () => void
  onSubmit: (input: GoalInput) => void
}

interface FormErrors {
  name?: string
  targetAmount?: string
  savedAmount?: string
}

function GoalForm({ goal, currency, isSaving, error, onCancel, onSubmit }: GoalFormProps) {
  const [name, setName] = useState(goal?.name ?? '')
  const [targetText, setTargetText] = useState(
    goal ? formatMoneyInput(goal.targetAmount, currency) : '',
  )
  const [savedText, setSavedText] = useState(
    goal ? formatMoneyInput(goal.savedAmount, currency) : '',
  )
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '')
  const [errors, setErrors] = useState<FormErrors>({})

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const targetAmount = parseMoney(targetText, currency)
    const savedAmount = savedText.trim() ? parseMoney(savedText, currency) : 0
    const nextErrors: FormErrors = {}

    if (!name.trim()) {
      nextErrors.name = 'Enter a name.'
    }

    if (targetAmount === null || targetAmount <= 0) {
      nextErrors.targetAmount = 'Enter a target greater than zero.'
    }

    if (savedAmount === null || savedAmount < 0) {
      nextErrors.savedAmount = 'Enter a saved amount of zero or more.'
    }

    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0 || targetAmount === null || savedAmount === null) {
      return
    }

    onSubmit({
      name: name.trim(),
      targetAmount,
      savedAmount,
      targetDate: targetDate || null,
    })
  }

  return (
    <>
      <DialogContent dividers>
        <Stack component="form" id="goal-form" spacing={2.5} onSubmit={handleSubmit} noValidate>
          {error ? (
            <Alert severity="error" role="alert">
              {error instanceof ApiError ? error.message : 'Something went wrong. Try again.'}
            </Alert>
          ) : null}

          <TextField
            label="Goal name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={Boolean(errors.name)}
            helperText={errors.name}
            placeholder="Laptop fund"
            required
            fullWidth
            autoFocus
          />

          <TextField
            label={`Target amount (${currency})`}
            value={targetText}
            onChange={(event) => setTargetText(event.target.value)}
            error={Boolean(errors.targetAmount)}
            helperText={
              errors.targetAmount ?? `Use up to ${currencyFractionDigits(currency)} decimal places.`
            }
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            required
            fullWidth
          />

          <TextField
            label={`Saved so far (${currency})`}
            value={savedText}
            onChange={(event) => setSavedText(event.target.value)}
            error={Boolean(errors.savedAmount)}
            helperText={errors.savedAmount ?? 'Leave empty for zero.'}
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            fullWidth
          />

          <TextField
            label="Target date (optional)"
            type="date"
            value={targetDate}
            onChange={(event) => setTargetDate(event.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            fullWidth
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
        <Button type="submit" form="goal-form" variant="contained" disabled={isSaving}>
          {isSaving ? 'Saving…' : 'Save goal'}
        </Button>
      </DialogActions>
    </>
  )
}

export function GoalDialog({
  open,
  goal,
  currency,
  isSaving,
  error,
  onClose,
  onSubmit,
}: GoalDialogProps) {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" fullScreen={fullScreen}>
      <DialogTitle>
        <Typography variant="h3" component="span">
          {goal ? 'Edit goal' : 'Add savings goal'}
        </Typography>
      </DialogTitle>
      <GoalForm
        key={goal?.id ?? 'new'}
        goal={goal}
        currency={currency}
        isSaving={isSaving}
        error={error}
        onCancel={onClose}
        onSubmit={onSubmit}
      />
    </Dialog>
  )
}
