import AddOutlinedIcon from '@mui/icons-material/AddOutlined'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Skeleton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import type { Category, RecordType } from '../../api/generated'
import { ApiError } from '../../shared/api'
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '../categories/categories.api'
import { authErrorMessage } from '../auth/auth-errors'
import { SettingsSection } from './SettingsSection'

const typeLabels: Record<RecordType, string> = {
  EXPENSE: 'Expense',
  INCOME: 'Income',
}

export function CategoriesSection() {
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [name, setName] = useState('')
  const [type, setType] = useState<RecordType>('EXPENSE')

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await listCategories()).data.categories,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['categories'] })

  const saveMutation = useMutation({
    mutationFn: () =>
      editing
        ? updateCategory(editing.id, { name: name.trim() })
        : createCategory({ name: name.trim(), type }),
    onSuccess: () => {
      void invalidate()
      setDialogOpen(false)
      setEditing(null)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (category: Category) => deleteCategory(category.id),
    onSuccess: () => void invalidate(),
  })

  const openCreate = () => {
    saveMutation.reset()
    setEditing(null)
    setName('')
    setType('EXPENSE')
    setDialogOpen(true)
  }

  const openEdit = (category: Category) => {
    saveMutation.reset()
    setEditing(category)
    setName(category.name)
    setType(category.type)
    setDialogOpen(true)
  }

  const closeDialog = () => {
    if (saveMutation.isPending) {
      return
    }

    setDialogOpen(false)
    setEditing(null)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    saveMutation.mutate()
  }

  const categories = categoriesQuery.data ?? []
  const errorMessage = (error: unknown) =>
    error instanceof ApiError ? error.message : 'Something went wrong. Try again.'

  return (
    <SettingsSection
      title="Categories"
      description="Predefined categories are shared by everyone. You can rename or delete the custom ones you add."
    >
      <Stack spacing={2.5}>
        <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
          <Button variant="outlined" startIcon={<AddOutlinedIcon />} onClick={openCreate}>
            Add category
          </Button>
        </Stack>

        {deleteMutation.isError ? (
          <Alert severity="error">{errorMessage(deleteMutation.error)}</Alert>
        ) : null}

        {categoriesQuery.isPending ? (
          <Stack spacing={1}>
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} variant="rounded" height={52} />
            ))}
          </Stack>
        ) : categoriesQuery.isError ? (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => void categoriesQuery.refetch()}>
                Try again
              </Button>
            }
          >
            {errorMessage(categoriesQuery.error)}
          </Alert>
        ) : (
          <Stack spacing={1}>
            {categories.map((category) => (
              <Stack
                key={category.id}
                direction="row"
                spacing={2}
                sx={{
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  px: 2,
                  py: 1.25,
                  border: 1,
                  borderColor: 'divider',
                  borderRadius: 2,
                }}
              >
                <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                  <Typography>{category.name}</Typography>
                  <Chip
                    size="small"
                    label={typeLabels[category.type]}
                    color={category.type === 'INCOME' ? 'success' : 'default'}
                  />
                  {category.isPredefined ? (
                    <Typography variant="body2" color="text.secondary">
                      Predefined
                    </Typography>
                  ) : null}
                </Stack>
                {category.isPredefined ? (
                  <Box sx={{ width: 80 }} />
                ) : (
                  <Stack direction="row" spacing={0.5}>
                    <Tooltip title="Rename">
                      <IconButton
                        aria-label={`Rename ${category.name}`}
                        onClick={() => openEdit(category)}
                      >
                        <EditOutlinedIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton
                        aria-label={`Delete ${category.name}`}
                        onClick={() => deleteMutation.mutate(category)}
                        disabled={deleteMutation.isPending}
                      >
                        <DeleteOutlinedIcon />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                )}
              </Stack>
            ))}
          </Stack>
        )}
      </Stack>

      <Dialog open={dialogOpen} onClose={closeDialog} fullWidth maxWidth="xs">
        <Stack component="form" onSubmit={submit}>
          <DialogTitle>{editing ? 'Rename category' : 'Add category'}</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2.5} sx={{ pt: 0.5 }}>
              {saveMutation.isError ? (
                <Alert severity="error">{authErrorMessage(saveMutation.error)}</Alert>
              ) : null}
              <TextField
                id="category-name"
                label="Name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                autoFocus
                fullWidth
                slotProps={{ htmlInput: { maxLength: 40 } }}
              />
              {editing ? null : (
                <TextField
                  id="category-type"
                  select
                  label="Type"
                  value={type}
                  onChange={(event) => setType(event.target.value as RecordType)}
                  fullWidth
                >
                  <MenuItem value="EXPENSE">Expense</MenuItem>
                  <MenuItem value="INCOME">Income</MenuItem>
                </TextField>
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={closeDialog} disabled={saveMutation.isPending}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={saveMutation.isPending || !name.trim()}
            >
              {editing ? 'Save name' : 'Add category'}
            </Button>
          </DialogActions>
        </Stack>
      </Dialog>
    </SettingsSection>
  )
}
