import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { useState, type FormEvent } from 'react'
import type {
  Category,
  RecurringFrequency,
  RecurringRule,
  RecurringRuleInput,
} from '../../api/generated'
import { ApiError } from '../../shared/api'
import { currencyFractionDigits, formatMoneyInput, parseMoney } from '../../shared/parse-money'
import { frequencyLabels } from './recurring.labels'

interface RecurringDialogProps {
  open: boolean
  rule: RecurringRule | null
  categories: Category[]
  currency: string
  isSaving: boolean
  error: unknown
  onClose: () => void
  onSubmit: (input: RecurringRuleInput) => void
}

interface RecurringFormProps {
  rule: RecurringRule | null
  categories: Category[]
  currency: string
  isSaving: boolean
  error: unknown
  onCancel: () => void
  onSubmit: (input: RecurringRuleInput) => void
}

interface FormErrors {
  title?: string
  amount?: string
  categoryId?: string
}

function todayDateOnly(): string {
  const now = new Date()
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 10)
}

function RecurringForm({
  rule,
  categories,
  currency,
  isSaving,
  error,
  onCancel,
  onSubmit,
}: RecurringFormProps) {
  const [title, setTitle] = useState(rule?.title ?? '')
  const [amountText, setAmountText] = useState(rule ? formatMoneyInput(rule.amount, currency) : '')
  const [categoryId, setCategoryId] = useState(rule?.category.id ?? '')
  const [frequency, setFrequency] = useState<RecurringFrequency>(rule?.frequency ?? 'MONTHLY')
  const [nextDueDate, setNextDueDate] = useState(rule?.nextDueDate ?? todayDateOnly())
  const [isSubscription, setIsSubscription] = useState(rule?.isSubscription ?? false)
  const [errors, setErrors] = useState<FormErrors>({})

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const amount = parseMoney(amountText, currency)
    const nextErrors: FormErrors = {}

    if (!title.trim()) {
      nextErrors.title = 'Enter a title.'
    }

    if (amount === null || amount <= 0) {
      nextErrors.amount = 'Enter an amount greater than zero.'
    }

    if (!categoryId) {
      nextErrors.categoryId = 'Choose a category.'
    }

    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0 || amount === null) {
      return
    }

    onSubmit({
      title: title.trim(),
      amount,
      categoryId,
      frequency,
      nextDueDate,
      isSubscription,
    })
  }

  return (
    <>
      <DialogContent dividers>
        <Stack
          component="form"
          id="recurring-form"
          spacing={2.5}
          onSubmit={handleSubmit}
          noValidate
        >
          {error ? (
            <Alert severity="error" role="alert">
              {error instanceof ApiError ? error.message : 'Something went wrong. Try again.'}
            </Alert>
          ) : null}

          <TextField
            label="Title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            error={Boolean(errors.title)}
            helperText={errors.title}
            placeholder="Rent"
            required
            fullWidth
            autoFocus
          />

          <TextField
            label={`Amount (${currency})`}
            value={amountText}
            onChange={(event) => setAmountText(event.target.value)}
            error={Boolean(errors.amount)}
            helperText={
              errors.amount ?? `Use up to ${currencyFractionDigits(currency)} decimal places.`
            }
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            required
            fullWidth
          />

          <TextField
            select
            label="Category"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            error={Boolean(errors.categoryId)}
            helperText={errors.categoryId}
            required
            fullWidth
          >
            {categories.map((category) => (
              <MenuItem key={category.id} value={category.id}>
                {category.name}
              </MenuItem>
            ))}
          </TextField>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              select
              label="Repeats"
              value={frequency}
              onChange={(event) => setFrequency(event.target.value as RecurringFrequency)}
              fullWidth
            >
              {(Object.keys(frequencyLabels) as RecurringFrequency[]).map((value) => (
                <MenuItem key={value} value={value}>
                  {frequencyLabels[value]}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              label="Next due date"
              type="date"
              value={nextDueDate}
              onChange={(event) => setNextDueDate(event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              required
              fullWidth
            />
          </Stack>

          <FormControlLabel
            control={
              <Switch
                checked={isSubscription}
                onChange={(event) => setIsSubscription(event.target.checked)}
              />
            }
            label="This is a subscription"
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
        <Button type="submit" form="recurring-form" variant="contained" disabled={isSaving}>
          {isSaving ? 'Saving…' : 'Save recurring expense'}
        </Button>
      </DialogActions>
    </>
  )
}

export function RecurringDialog({
  open,
  rule,
  categories,
  currency,
  isSaving,
  error,
  onClose,
  onSubmit,
}: RecurringDialogProps) {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" fullScreen={fullScreen}>
      <DialogTitle>
        <Typography variant="h3" component="span">
          {rule ? 'Edit recurring expense' : 'Add recurring expense'}
        </Typography>
      </DialogTitle>
      <RecurringForm
        key={rule?.id ?? 'new'}
        rule={rule}
        categories={categories}
        currency={currency}
        isSaving={isSaving}
        error={error}
        onCancel={onClose}
        onSubmit={onSubmit}
      />
    </Dialog>
  )
}
