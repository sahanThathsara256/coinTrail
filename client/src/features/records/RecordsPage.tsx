import AddOutlinedIcon from '@mui/icons-material/AddOutlined'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined'
import RestoreFromTrashOutlinedIcon from '@mui/icons-material/RestoreFromTrashOutlined'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Skeleton,
  Snackbar,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useDeferredValue, useMemo, useState } from 'react'
import type { Record, RecordInput, RecordType, RecordWarning } from '../../api/generated'
import { ApiError } from '../../shared/api'
import { AppShell } from '../../shared/AppShell'
import { Money } from '../../shared/Money'
import { useTimePeriod } from '../../shared/use-time-period'
import { useAuth } from '../auth/use-auth'
import { listCategories } from '../categories/categories.api'
import { RecordDialog } from './RecordDialog'
import {
  createRecord,
  deleteRecord,
  listRecords,
  restoreRecord,
  updateRecord,
  type RecordFilters,
} from './records.api'

function formatDate(date: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00.000Z`))
}

function signedAmount(record: Record): number {
  return record.type === 'EXPENSE' ? -record.amount : record.amount
}

interface RecordActionsProps {
  record: Record
  trashed: boolean
  onEdit: (record: Record) => void
  onDelete: (record: Record) => void
  onRestore: (record: Record) => void
}

function RecordActions({ record, trashed, onEdit, onDelete, onRestore }: RecordActionsProps) {
  if (trashed) {
    return (
      <Tooltip title="Restore">
        <IconButton aria-label={`Restore ${record.title}`} onClick={() => onRestore(record)}>
          <RestoreFromTrashOutlinedIcon />
        </IconButton>
      </Tooltip>
    )
  }

  return (
    <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end' }}>
      <Tooltip title="Edit">
        <IconButton aria-label={`Edit ${record.title}`} onClick={() => onEdit(record)}>
          <EditOutlinedIcon />
        </IconButton>
      </Tooltip>
      <Tooltip title="Delete">
        <IconButton aria-label={`Delete ${record.title}`} onClick={() => onDelete(record)}>
          <DeleteOutlinedIcon />
        </IconButton>
      </Tooltip>
    </Stack>
  )
}

export function RecordsPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const currency = user?.currency ?? 'USD'
  const { period } = useTimePeriod()

  const [search, setSearch] = useState('')
  const [type, setType] = useState<'' | RecordType>('')
  const [categoryId, setCategoryId] = useState('')
  const [trashed, setTrashed] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Record | null>(null)
  const [undoRecord, setUndoRecord] = useState<Record | null>(null)
  const [warnings, setWarnings] = useState<RecordWarning[]>([])

  const deferredSearch = useDeferredValue(search)

  const filters = useMemo<RecordFilters>(
    () => ({
      ...(deferredSearch.trim() ? { search: deferredSearch.trim() } : {}),
      ...(type ? { type } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(period.from ? { from: period.from } : {}),
      ...(period.to ? { to: period.to } : {}),
      ...(trashed ? { trashed: 'true' as const } : {}),
    }),
    [deferredSearch, type, categoryId, period.from, period.to, trashed],
  )

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await listCategories()).data.categories,
    staleTime: 5 * 60_000,
  })

  const recordsQuery = useQuery({
    queryKey: ['records', filters],
    queryFn: async () => (await listRecords(filters)).data.records,
  })

  const invalidateRecords = () => {
    void queryClient.invalidateQueries({ queryKey: ['records'] })
    void queryClient.invalidateQueries({ queryKey: ['alerts'] })
    void queryClient.invalidateQueries({ queryKey: ['budgets'] })
    void queryClient.invalidateQueries({ queryKey: ['reports'] })
  }

  const saveMutation = useMutation({
    // Only creating a record can surface the unusual spending and duplicate
    // warnings; editing returns none and clears any that are still on screen.
    mutationFn: async ({ id, input }: { id?: string; input: RecordInput }) => {
      if (id) {
        await updateRecord(id, input)
        return []
      }

      const created = await createRecord(input)
      return created.data.warnings
    },
    onSuccess: (warnings) => {
      invalidateRecords()
      setDialogOpen(false)
      setEditing(null)
      setWarnings(warnings)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (record: Record) => deleteRecord(record.id),
    onSuccess: (_response, record) => {
      invalidateRecords()
      setUndoRecord(record)
    },
  })

  const restoreMutation = useMutation({
    mutationFn: (record: Record) => restoreRecord(record.id),
    onSuccess: () => {
      invalidateRecords()
      setUndoRecord(null)
    },
  })

  const categories = categoriesQuery.data ?? []
  const records = recordsQuery.data ?? []
  const hasFilters = Boolean(search || type || categoryId || trashed)
  const periodActive = Boolean(period.from || period.to)
  const categoryOptions = type ? categories.filter((item) => item.type === type) : categories

  const openCreate = () => {
    saveMutation.reset()
    setEditing(null)
    setDialogOpen(true)
  }

  const openEdit = (record: Record) => {
    saveMutation.reset()
    setEditing(record)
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
    <AppShell title="Records">
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ mb: 3, justifyContent: 'space-between', alignItems: { sm: 'center' } }}
      >
        <Typography color="text.secondary">
          Add expenses and income, then search and filter them here.
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddOutlinedIcon />}
          onClick={openCreate}
          disabled={trashed}
        >
          Add record
        </Button>
      </Stack>

      {warnings.length > 0 ? (
        <Stack spacing={1} sx={{ mb: 3 }}>
          {warnings.map((warning, index) => (
            <Alert
              key={`${warning.type}-${index}`}
              severity="warning"
              onClose={() => setWarnings((current) => current.filter((_, i) => i !== index))}
            >
              {warning.message}
            </Alert>
          ))}
        </Stack>
      ) : null}

      <Paper sx={{ p: 2, mb: 3 }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' },
            gap: 2,
            alignItems: 'center',
          }}
        >
          <TextField
            label="Search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            fullWidth
          />

          <TextField
            select
            label="Type"
            value={type}
            onChange={(event) => {
              setType(event.target.value as '' | RecordType)
              setCategoryId('')
            }}
            fullWidth
          >
            <MenuItem value="">All types</MenuItem>
            <MenuItem value="EXPENSE">Expenses</MenuItem>
            <MenuItem value="INCOME">Income</MenuItem>
          </TextField>

          <TextField
            select
            label="Category"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            fullWidth
          >
            <MenuItem value="">All categories</MenuItem>
            {categoryOptions.map((category) => (
              <MenuItem key={category.id} value={category.id}>
                {category.name}
              </MenuItem>
            ))}
          </TextField>

          <FormControlLabel
            control={
              <Switch checked={trashed} onChange={(event) => setTrashed(event.target.checked)} />
            }
            label="Show trash"
          />
        </Box>
      </Paper>

      {recordsQuery.isPending ? (
        <Stack spacing={1.5} aria-label="Loading records">
          {[0, 1, 2].map((row) => (
            <Skeleton key={row} variant="rounded" height={64} />
          ))}
        </Stack>
      ) : recordsQuery.isError ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void recordsQuery.refetch()}>
              Try again
            </Button>
          }
        >
          {recordsQuery.error instanceof ApiError
            ? recordsQuery.error.message
            : 'Could not load your records.'}
        </Alert>
      ) : records.length === 0 ? (
        <Paper sx={{ p: { xs: 4, sm: 6 }, textAlign: 'center' }}>
          <ReceiptLongOutlinedIcon sx={{ fontSize: 40, color: 'text.secondary' }} />
          <Typography variant="h3" component="h2" sx={{ mt: 1 }}>
            {trashed
              ? 'The trash is empty'
              : hasFilters
                ? 'No records match these filters'
                : periodActive
                  ? 'No records in this period'
                  : 'No records yet'}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1 }}>
            {trashed
              ? 'Deleted records stay here for 30 days before they are removed for good.'
              : hasFilters
                ? 'Try a different search or filter.'
                : periodActive
                  ? 'Choose another period or add a record to see it here.'
                  : 'Add your first expense or income to start tracking your money.'}
          </Typography>
          {!trashed ? (
            <Button variant="contained" onClick={openCreate} sx={{ mt: 3 }}>
              {hasFilters || periodActive ? 'Add record' : 'Add your first record'}
            </Button>
          ) : null}
        </Paper>
      ) : (
        <>
          <Paper sx={{ display: { xs: 'none', md: 'block' }, overflow: 'hidden' }}>
            <Table aria-label="Records">
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Title</TableCell>
                  <TableCell>Category</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {records.map((record) => (
                  <TableRow key={record.id} hover>
                    <TableCell>{formatDate(record.date)}</TableCell>
                    <TableCell>
                      <Typography variant="subtitle2">{record.title}</Typography>
                      {record.tags.length > 0 ? (
                        <Stack direction="row" spacing={0.5} sx={{ mt: 0.5, flexWrap: 'wrap' }}>
                          {record.tags.map((tag) => (
                            <Chip key={tag} label={tag} size="small" />
                          ))}
                        </Stack>
                      ) : null}
                    </TableCell>
                    <TableCell>{record.category.name}</TableCell>
                    <TableCell align="right">
                      <Money
                        minorUnits={signedAmount(record)}
                        currency={currency}
                        sx={{
                          color: record.type === 'EXPENSE' ? 'expense.main' : 'income.main',
                        }}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <RecordActions
                        record={record}
                        trashed={trashed}
                        onEdit={openEdit}
                        onDelete={(item) => deleteMutation.mutate(item)}
                        onRestore={(item) => restoreMutation.mutate(item)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>

          <Stack spacing={1.5} sx={{ display: { xs: 'flex', md: 'none' } }}>
            {records.map((record) => (
              <Card key={record.id}>
                <CardContent>
                  <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between' }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle1">{record.title}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {formatDate(record.date)} · {record.category.name}
                      </Typography>
                    </Box>
                    <Money
                      minorUnits={signedAmount(record)}
                      currency={currency}
                      sx={{
                        color: record.type === 'EXPENSE' ? 'expense.main' : 'income.main',
                      }}
                    />
                  </Stack>
                  {record.tags.length > 0 ? (
                    <Stack direction="row" spacing={0.5} sx={{ mt: 1, flexWrap: 'wrap' }}>
                      {record.tags.map((tag) => (
                        <Chip key={tag} label={tag} size="small" />
                      ))}
                    </Stack>
                  ) : null}
                  <RecordActions
                    record={record}
                    trashed={trashed}
                    onEdit={openEdit}
                    onDelete={(item) => deleteMutation.mutate(item)}
                    onRestore={(item) => restoreMutation.mutate(item)}
                  />
                </CardContent>
              </Card>
            ))}
          </Stack>
        </>
      )}

      <RecordDialog
        open={dialogOpen}
        record={editing}
        categories={categories}
        currency={currency}
        isSaving={saveMutation.isPending}
        error={saveMutation.error}
        onClose={closeDialog}
        onSubmit={(input) => saveMutation.mutate({ id: editing?.id, input })}
      />

      <Snackbar
        open={Boolean(undoRecord)}
        autoHideDuration={6000}
        onClose={() => setUndoRecord(null)}
        message="Record moved to the trash."
        action={
          <Button
            color="inherit"
            size="small"
            disabled={restoreMutation.isPending}
            onClick={() => {
              if (undoRecord) {
                restoreMutation.mutate(undoRecord)
              }
            }}
          >
            Undo
          </Button>
        }
      />
    </AppShell>
  )
}
