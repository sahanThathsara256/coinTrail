import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { useState, type FormEvent } from 'react'
import type { Budget, BudgetScope, Category } from '../../api/generated'
import { ApiError } from '../../shared/api'
import { currencyFractionDigits, formatMoneyInput, parseMoney } from '../../shared/parse-money'

interface BudgetDialogProps {
  open: boolean
  scope: BudgetScope
  budget: Budget | null
  categories: Category[]
  currency: string
  isSaving: boolean
  error: unknown
  onClose: () => void
  onSubmit: (input: { scope: BudgetScope; categoryId?: string; amount: number }) => void
}

interface BudgetFormProps {
  scope: BudgetScope
  budget: Budget | null
  categories: Category[]
  currency: string
  isSaving: boolean
  error: unknown
  onCancel: () => void
  onSubmit: (input: { scope: BudgetScope; categoryId?: string; amount: number }) => void
}

function BudgetForm({
  scope,
  budget,
  categories,
  currency,
  isSaving,
  error,
  onCancel,
  onSubmit,
}: BudgetFormProps) {
  const [amountText, setAmountText] = useState(
    budget ? formatMoneyInput(budget.amount, currency) : '',
  )
  const [categoryId, setCategoryId] = useState(budget?.category?.id ?? '')
  const [amountError, setAmountError] = useState<string | null>(null)
  const [categoryError, setCategoryError] = useState<string | null>(null)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const parsedAmount = parseMoney(amountText, currency)
    const nextAmountError =
      parsedAmount === null || parsedAmount <= 0 ? 'Enter an amount greater than zero.' : null
    const nextCategoryError = scope === 'CATEGORY' && !categoryId ? 'Choose a category.' : null

    setAmountError(nextAmountError)
    setCategoryError(nextCategoryError)

    if (nextAmountError || nextCategoryError || parsedAmount === null) {
      return
    }

    onSubmit({
      scope,
      amount: parsedAmount,
      ...(scope === 'CATEGORY' ? { categoryId } : {}),
    })
  }

  return (
    <>
      <DialogContent dividers>
        <Stack component="form" id="budget-form" spacing={2.5} onSubmit={handleSubmit} noValidate>
          {error ? (
            <Alert severity="error" role="alert">
              {error instanceof ApiError ? error.message : 'Something went wrong. Try again.'}
            </Alert>
          ) : null}

          {scope === 'CATEGORY' && budget ? (
            <Typography color="text.secondary">
              {budget.category?.name ?? 'Category'} budget
            </Typography>
          ) : null}

          {scope === 'CATEGORY' && !budget ? (
            <TextField
              select
              label="Category"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              error={Boolean(categoryError)}
              helperText={categoryError}
              required
              fullWidth
              autoFocus
            >
              {categories.map((category) => (
                <MenuItem key={category.id} value={category.id}>
                  {category.name}
                </MenuItem>
              ))}
            </TextField>
          ) : null}

          <TextField
            label={`Amount (${currency})`}
            value={amountText}
            onChange={(event) => setAmountText(event.target.value)}
            error={Boolean(amountError)}
            helperText={
              amountError ?? `Use up to ${currencyFractionDigits(currency)} decimal places.`
            }
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            required
            fullWidth
            autoFocus={scope === 'OVERALL' || Boolean(budget)}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
        <Button type="submit" form="budget-form" variant="contained" disabled={isSaving}>
          {isSaving ? 'Saving…' : 'Save budget'}
        </Button>
      </DialogActions>
    </>
  )
}

export function BudgetDialog({
  open,
  scope,
  budget,
  categories,
  currency,
  isSaving,
  error,
  onClose,
  onSubmit,
}: BudgetDialogProps) {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" fullScreen={fullScreen}>
      <DialogTitle>
        <Typography variant="h3" component="span">
          {budget
            ? 'Edit budget'
            : scope === 'OVERALL'
              ? 'Set overall budget'
              : 'Add category budget'}
        </Typography>
      </DialogTitle>
      <BudgetForm
        key={`${scope}-${budget?.id ?? categoryKey(categories)}`}
        scope={scope}
        budget={budget}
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

function categoryKey(categories: Category[]): string {
  return categories.map((category) => category.id).join(':')
}
