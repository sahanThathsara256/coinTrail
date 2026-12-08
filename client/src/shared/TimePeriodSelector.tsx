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
} from '@mui/material'
import { useState } from 'react'
import { PERIOD_LABELS, PERIOD_PRESETS, todayDateOnly, type PeriodPreset } from './time-period'
import { useTimePeriod } from './use-time-period'

interface TimePeriodSelectorProps {
  compact?: boolean
}

export function TimePeriodSelector({ compact = false }: TimePeriodSelectorProps) {
  const { preset, customFrom, customTo, setPreset, setCustomRange } = useTimePeriod()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [error, setError] = useState<string | null>(null)

  const openCustomDialog = () => {
    setFrom(customFrom || todayDateOnly())
    setTo(customTo || todayDateOnly())
    setError(null)
    setDialogOpen(true)
  }

  const handlePresetChange = (next: PeriodPreset) => {
    if (next === 'CUSTOM') {
      openCustomDialog()
      return
    }

    setPreset(next)
  }

  const applyCustomRange = () => {
    if (!from || !to) {
      setError('Choose both a from date and a to date.')
      return
    }

    if (from > to) {
      setError('The from date must be on or before the to date.')
      return
    }

    setCustomRange(from, to)
    setDialogOpen(false)
  }

  return (
    <>
      <TextField
        select
        size="small"
        label="Period"
        value={preset}
        onChange={(event) => handlePresetChange(event.target.value as PeriodPreset)}
        sx={{ minWidth: compact ? 150 : 176 }}
      >
        {PERIOD_PRESETS.map((value) => (
          <MenuItem key={value} value={value}>
            {PERIOD_LABELS[value]}
          </MenuItem>
        ))}
      </TextField>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Custom date range</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2.5}>
            {error ? <Alert severity="error">{error}</Alert> : null}
            <TextField
              label="From"
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              fullWidth
              autoFocus
            />
            <TextField
              label="To"
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={applyCustomRange}>
            Apply
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
