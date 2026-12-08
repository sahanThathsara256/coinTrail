import {
  Alert,
  Button,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import type { BudgetAlertPreference, ThemePreference } from '../../api/generated'
import { chooseCurrency, updateSettings } from '../auth/auth.api'
import { authErrorMessage } from '../auth/auth-errors'
import { useAuth } from '../auth/use-auth'
import { setBudgetAlertPreference } from '../budgets/budgets.api'
import { SettingsSection } from './SettingsSection'
import { ALERT_OPTIONS, CURRENCY_CODES, THEME_OPTIONS, currencyLabel } from './settings.constants'

export function PreferencesSection() {
  const { user, applyUser } = useAuth()
  const [currency, setCurrency] = useState(user?.currency ?? 'USD')
  const [notice, setNotice] = useState<string | null>(null)

  const themeMutation = useMutation({
    mutationFn: updateSettings,
    onSuccess: (response) => {
      applyUser(response.data.user)
      setNotice('Theme preference saved.')
    },
  })

  const alertMutation = useMutation({
    mutationFn: setBudgetAlertPreference,
    onSuccess: () => setNotice('Budget alert preference saved.'),
  })

  const currencyMutation = useMutation({
    mutationFn: chooseCurrency,
    onSuccess: (response) => {
      applyUser(response.data.user)
      setNotice('Your currency has been set. It cannot be changed later.')
    },
  })

  if (!user) {
    return null
  }

  const theme: ThemePreference = user.themePreference
  const alertPreference: BudgetAlertPreference = user.budgetAlertPreference
  const currencyLocked = Boolean(user.currencyChosenAt)

  const saveTheme = (next: ThemePreference | null) => {
    if (!next || next === theme) {
      return
    }

    setNotice(null)
    themeMutation.mutate({ themePreference: next })
  }

  const saveAlertPreference = (next: BudgetAlertPreference | null) => {
    if (!next || next === alertPreference) {
      return
    }

    setNotice(null)
    alertMutation.mutate(next)
  }

  const saveCurrency = () => {
    setNotice(null)
    currencyMutation.mutate({ currency })
  }

  return (
    <SettingsSection
      title="Preferences"
      description="Currency, appearance, and in-app budget alerts."
    >
      <Stack spacing={3.5} sx={{ maxWidth: 560 }}>
        {notice ? <Alert severity="success">{notice}</Alert> : null}
        {themeMutation.isError ? (
          <Alert severity="error">{authErrorMessage(themeMutation.error)}</Alert>
        ) : null}
        {alertMutation.isError ? (
          <Alert severity="error">{authErrorMessage(alertMutation.error)}</Alert>
        ) : null}
        {currencyMutation.isError ? (
          <Alert severity="error">{authErrorMessage(currencyMutation.error)}</Alert>
        ) : null}

        <Stack spacing={1}>
          <Typography component="h3" variant="h4">
            Currency
          </Typography>
          {currencyLocked ? (
            <Typography color="text.secondary">
              Your account uses{' '}
              <Typography component="span" color="text.primary" sx={{ fontWeight: 500 }}>
                {currencyLabel(user.currency)}
              </Typography>
              . This cannot be changed.
            </Typography>
          ) : (
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={2}
              sx={{ alignItems: { sm: 'center' } }}
            >
              <TextField
                select
                label="Currency"
                value={currency}
                onChange={(event) => setCurrency(event.target.value)}
                helperText="Choose carefully — the currency is locked after you save it."
                sx={{ minWidth: 260 }}
              >
                {CURRENCY_CODES.map((code) => (
                  <MenuItem key={code} value={code}>
                    {currencyLabel(code)}
                  </MenuItem>
                ))}
              </TextField>
              <Button
                variant="contained"
                onClick={saveCurrency}
                disabled={currencyMutation.isPending}
              >
                Save currency
              </Button>
            </Stack>
          )}
        </Stack>

        <Stack spacing={1}>
          <Typography component="h3" variant="h4">
            Appearance
          </Typography>
          <ToggleButtonGroup
            exclusive
            value={theme}
            onChange={(_event, next: ThemePreference | null) => saveTheme(next)}
            aria-label="Theme"
            disabled={themeMutation.isPending}
          >
            {THEME_OPTIONS.map((option) => (
              <ToggleButton key={option.value} value={option.value}>
                {option.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          <Typography variant="body2" color="text.secondary">
            The app follows your device unless you choose light or dark here.
          </Typography>
        </Stack>

        <Stack spacing={1}>
          <Typography component="h3" variant="h4">
            Budget alerts
          </Typography>
          <Typography color="text.secondary">
            Choose when CoinTrail shows the in-app alert as spending approaches a budget.
          </Typography>
          <ToggleButtonGroup
            exclusive
            value={alertPreference}
            onChange={(_event, next: BudgetAlertPreference | null) => saveAlertPreference(next)}
            aria-label="Budget alert levels"
            disabled={alertMutation.isPending}
          >
            {ALERT_OPTIONS.map((option) => (
              <ToggleButton key={option.value} value={option.value}>
                {option.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </Stack>
      </Stack>
    </SettingsSection>
  )
}
