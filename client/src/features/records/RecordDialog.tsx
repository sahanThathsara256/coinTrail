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
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { useState, type FormEvent } from 'react'
import type { Category, Record, RecordInput, RecordType } from '../../api/generated'
import { ApiError } from '../../shared/api'
import { currencyFractionDigits, formatMoneyInput, parseMoney } from '../../shared/parse-money'

interface RecordDialogProps {
  open: boolean
  record: Record | null
  categories: Category[]
  currency: string
  isSaving: boolean
  error: unknown
  onClose: () => void
  onSubmit: (input: RecordInput) => void
}

interface FormErrors {
  title?: string
  amount?: string
  date?: string
  category?: string
}

function todayDateOnly(): string {
  const now = new Date()
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 10)
}

function initialAmount(record: Record | null, currency: string): string {
  return record ? formatMoneyInput(record.amount, currency) : ''
}

interface RecordFormProps {
  record: Record | null
  categories: Category[]
  currency: string
  isSaving: boolean
  error: unknown
  onCancel: () => void
  onSubmit: (input: RecordInput) => void
}

function RecordForm({
  record,
  categories,
  currency,
  isSaving,
  error,
  onCancel,
  onSubmit,
}: RecordFormProps) {
  const [type, setType] = useState<RecordType>(record?.type ?? 'EXPENSE')
  const [title, setTitle] = useState(record?.title ?? '')
  const [amountText, setAmountText] = useState(initialAmount(record, currency))
  const [date, setDate] = useState(record?.date ?? todayDateOnly())
  const [categoryId, setCategoryId] = useState(record?.category.id ?? '')
  const [description, setDescription] = useState(record?.description ?? '')
  const [notes, setNotes] = useState(record?.notes ?? '')
  const [tags, setTags] = useState(record?.tags.join(', ') ?? '')
  const [errors, setErrors] = useState<FormErrors>({})

  const typeCategories = categories.filter((category) => category.type === type)

  const handleTypeChange = (next: RecordType | null) => {
    if (!next) {
      return
    }

    setType(next)

    const selected = categories.find((category) => category.id === categoryId)
    if (selected && selected.type !== next) {
      setCategoryId('')
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const parsedAmount = parseMoney(amountText, currency)
    const nextErrors: FormErrors = {}

    if (!title.trim()) {
      nextErrors.title = 'Enter a title.'
    }

    if (parsedAmount === null || parsedAmount <= 0) {
      nextErrors.amount = 'Enter an amount greater than zero.'
    }

    if (!date) {
      nextErrors.date = 'Choose a date.'
    }

    if (!categoryId) {
      nextErrors.category = 'Choose a category.'
    }

    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0 || parsedAmount === null) {
      return
    }

    onSubmit({
      title: title.trim(),
      amount: parsedAmount,
      type,
      date,
      categoryId,
      description: description.trim() || null,
      notes: notes.trim() || null,
      tags: tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean)
        .slice(0, 10),
    })
  }

  return (
    <>
      <DialogContent dividers>
        <Stack component="form" id="record-form" spacing={2.5} onSubmit={handleSubmit} noValidate>
          {error ? (
            <Alert severity="error" role="alert">
              {error instanceof ApiError ? error.message : 'Something went wrong. Try again.'}
            </Alert>
          ) : null}

          <ToggleButtonGroup
            exclusive
            fullWidth
            value={type}
            onChange={(_event, next: RecordType | null) => handleTypeChange(next)}
            aria-label="Record type"
          >
            <ToggleButton value="EXPENSE">Expense</ToggleButton>
            <ToggleButton value="INCOME">Income</ToggleButton>
          </ToggleButtonGroup>

          <TextField
            label="Title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            error={Boolean(errors.title)}
            helperText={errors.title}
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
            label="Date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            error={Boolean(errors.date)}
            helperText={errors.date}
            slotProps={{ inputLabel: { shrink: true } }}
            required
            fullWidth
          />

          <TextField
            select
            label="Category"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            error={Boolean(errors.category)}
            helperText={errors.category}
            required
            fullWidth
          >
            {typeCategories.map((category) => (
              <MenuItem key={category.id} value={category.id}>
                {category.name}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            label="Description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            multiline
            minRows={2}
            fullWidth
          />

          <TextField
            label="Notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            multiline
            minRows={2}
            fullWidth
          />

          <TextField
            label="Tags (comma separated)"
            value={tags}
            onChange={(event) => setTags(event.target.value)}
            helperText="Up to 10 tags."
            fullWidth
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
        <Button type="submit" form="record-form" variant="contained" disabled={isSaving}>
          {isSaving ? 'Saving…' : 'Save record'}
        </Button>
      </DialogActions>
    </>
  )
}

export function RecordDialog({
  open,
  record,
  categories,
  currency,
  isSaving,
  error,
  onClose,
  onSubmit,
}: RecordDialogProps) {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" fullScreen={fullScreen}>
      <DialogTitle>
        <Typography variant="h3" component="span">
          {record ? 'Edit record' : 'Add record'}
        </Typography>
      </DialogTitle>
      <RecordForm
        key={record?.id ?? 'new'}
        record={record}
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
