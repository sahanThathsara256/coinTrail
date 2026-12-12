import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import type {
  Category,
  CategorySuggestion,
  Record,
  RecordDraft,
  RecordInput,
  RecordType,
} from '../../api/generated'
import { ApiError } from '../../shared/api'
import { currencyFractionDigits, formatMoneyInput, parseMoney } from '../../shared/parse-money'
import { draftRecord, suggestCategory } from './records.api'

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
  draft: RecordDraft | null
  categories: Category[]
  currency: string
  isSaving: boolean
  error: unknown
  onCancel: () => void
  onSubmit: (input: RecordInput) => void
}

function RecordForm({
  record,
  draft,
  categories,
  currency,
  isSaving,
  error,
  onCancel,
  onSubmit,
}: RecordFormProps) {
  // A confirmed AI draft pre-fills the form; its values win over the record's.
  const [type, setType] = useState<RecordType>(draft?.type ?? record?.type ?? 'EXPENSE')
  const [title, setTitle] = useState(draft?.title ?? record?.title ?? '')
  const [amountText, setAmountText] = useState(
    draft ? formatMoneyInput(draft.amount, currency) : initialAmount(record, currency),
  )
  const [date, setDate] = useState(draft?.date ?? record?.date ?? todayDateOnly())
  const [categoryId, setCategoryId] = useState(draft?.categoryId ?? record?.category.id ?? '')
  const [description, setDescription] = useState(record?.description ?? '')
  const [notes, setNotes] = useState(record?.notes ?? '')
  const [tags, setTags] = useState(record?.tags.join(', ') ?? '')
  const [errors, setErrors] = useState<FormErrors>({})
  const [suggestion, setSuggestion] = useState<{
    key: string
    data: CategorySuggestion
  } | null>(null)
  const [dismissedKey, setDismissedKey] = useState<string | null>(null)

  const typeCategories = categories.filter((category) => category.type === type)

  const suggestTitle = title.trim()
  const suggestDescription = description.trim()
  const suggestionKey = `${type}:${suggestTitle}:${suggestDescription}`

  useEffect(() => {
    // The suggestion only helps while the category is still empty and the record
    // is new, so the user's own choice is never second-guessed.
    if (record || categoryId || suggestTitle.length < 2 || dismissedKey === suggestionKey) {
      return
    }

    let active = true
    const timer = setTimeout(() => {
      suggestCategory({
        title: suggestTitle,
        description: suggestDescription || null,
        type,
      })
        .then((response) => {
          if (active) {
            setSuggestion({ key: suggestionKey, data: response.data.suggestion })
          }
        })
        .catch(() => {
          // Without a suggestion the form keeps working exactly as before; the
          // stale suggestion is already hidden by its key.
        })
    }, 700)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [record, categoryId, suggestTitle, suggestDescription, type, dismissedKey, suggestionKey])

  // Derived so a changed title, a chosen category, or a dismissal hides the
  // suggestion immediately without state effects.
  const visibleSuggestion =
    !record && !categoryId && dismissedKey !== suggestionKey
      ? suggestion?.key === suggestionKey
        ? suggestion.data
        : null
      : null

  const dismissSuggestion = () => {
    setDismissedKey(suggestionKey)
    setSuggestion(null)
  }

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

          {visibleSuggestion ? (
            <Alert
              severity="info"
              action={
                <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                  <Button
                    color="inherit"
                    size="small"
                    aria-label={`Use the ${visibleSuggestion.categoryName} suggestion`}
                    onClick={() => setCategoryId(visibleSuggestion.categoryId)}
                  >
                    Use
                  </Button>
                  <IconButton
                    size="small"
                    color="inherit"
                    aria-label="Dismiss the category suggestion"
                    onClick={dismissSuggestion}
                  >
                    <CloseOutlinedIcon fontSize="small" />
                  </IconButton>
                </Stack>
              }
            >
              {visibleSuggestion.source === 'AI'
                ? `AI suggests ${visibleSuggestion.categoryName}.`
                : `Suggested category: ${visibleSuggestion.categoryName}.`}
            </Alert>
          ) : null}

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

interface SentenceTabProps {
  onDraft: (draft: RecordDraft) => void
  onCancel: () => void
}

function SentenceTab({ onDraft, onCancel }: SentenceTabProps) {
  const [sentence, setSentence] = useState('')
  const mutation = useMutation({
    mutationFn: () => draftRecord({ sentence: sentence.trim() }),
    onSuccess: (response) => onDraft(response.data.draft),
  })

  const error = mutation.error
  const busy = mutation.isPending

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (sentence.trim() && !busy) {
      mutation.mutate()
    }
  }

  return (
    <>
      <DialogContent dividers>
        <Stack component="form" id="sentence-form" spacing={2.5} onSubmit={handleSubmit} noValidate>
          {error ? (
            <Alert
              severity={error instanceof ApiError && error.code === 'AI_BUSY' ? 'info' : 'warning'}
              role="alert"
            >
              {error instanceof ApiError ? error.message : 'Something went wrong. Try again.'}
            </Alert>
          ) : null}

          <TextField
            label="Describe your record"
            value={sentence}
            onChange={(event) => setSentence(event.target.value)}
            helperText="For example: Coffee 350 yesterday."
            multiline
            minRows={2}
            fullWidth
            autoFocus
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button
          type="submit"
          form="sentence-form"
          variant="contained"
          disabled={busy || !sentence.trim()}
        >
          {busy ? 'Drafting…' : 'Draft record'}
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
  const [tab, setTab] = useState<'form' | 'sentence'>('form')
  const [draft, setDraft] = useState<RecordDraft | null>(null)
  const [draftSequence, setDraftSequence] = useState(0)

  const applyDraft = (next: RecordDraft) => {
    setDraft(next)
    setDraftSequence((current) => current + 1)
    setTab('form')
  }

  // A confirmed draft pre-fills the form, so remount it to pick up the values.
  const formKey = `${record?.id ?? 'new'}-${draftSequence}`

  const handleClose = () => {
    setTab('form')
    setDraft(null)
    onClose()
  }

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm" fullScreen={fullScreen}>
      <DialogTitle>
        <Typography variant="h3" component="span">
          {record ? 'Edit record' : 'Add record'}
        </Typography>
      </DialogTitle>
      {!record ? (
        <Box sx={{ px: 3, pt: 1, borderBottom: 1, borderColor: 'divider' }}>
          <Tabs
            value={tab}
            onChange={(_event, next: 'form' | 'sentence') => setTab(next)}
            aria-label="Add record method"
          >
            <Tab label="Form" value="form" />
            <Tab label="Type a sentence" value="sentence" />
          </Tabs>
        </Box>
      ) : null}
      {tab === 'form' ? (
        <RecordForm
          key={formKey}
          record={record}
          draft={draft}
          categories={categories}
          currency={currency}
          isSaving={isSaving}
          error={error}
          onCancel={handleClose}
          onSubmit={(input) => {
            setDraft(null)
            onSubmit(input)
          }}
        />
      ) : (
        <SentenceTab onDraft={applyDraft} onCancel={handleClose} />
      )}
    </Dialog>
  )
}
