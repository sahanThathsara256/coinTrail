import { Alert, FormControlLabel, FormGroup, Link, Stack, Switch, Typography } from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import type { UpdateSettingsInput } from '../../api/generated'
import { updateSettings } from '../auth/auth.api'
import { authErrorMessage } from '../auth/auth-errors'
import { useAuth } from '../auth/use-auth'
import { SettingsSection } from './SettingsSection'
import { AI_PRIVACY_NOTICE } from './settings.constants'

export function AiPrivacySection() {
  const { user, applyUser } = useAuth()

  const mutation = useMutation({
    mutationFn: updateSettings,
    onSuccess: (response) => applyUser(response.data.user),
  })

  if (!user) {
    return null
  }

  const update = (input: UpdateSettingsInput) => {
    mutation.mutate(input)
  }

  return (
    <SettingsSection
      title="AI and privacy"
      description="Decide which AI features can use your data."
    >
      <Stack spacing={2.5}>
        {mutation.isError ? (
          <Alert severity="error">{authErrorMessage(mutation.error)}</Alert>
        ) : null}

        <FormGroup>
          <FormControlLabel
            control={
              <Switch
                checked={user.aiEnabled}
                onChange={(event) => update({ aiEnabled: event.target.checked })}
                disabled={mutation.isPending}
              />
            }
            label="Use AI features"
          />
          <Typography variant="body2" color="text.secondary" sx={{ ml: 6, mb: 1 }}>
            Turns every AI feature on or off. The rest of CoinTrail keeps working either way.
          </Typography>

          <FormControlLabel
            control={
              <Switch
                checked={user.receiptScanningEnabled}
                onChange={(event) => update({ receiptScanningEnabled: event.target.checked })}
                disabled={mutation.isPending || !user.aiEnabled}
              />
            }
            label="Receipt scanning"
          />
          <Typography variant="body2" color="text.secondary" sx={{ ml: 6, mb: 1 }}>
            Lets AI read an uploaded receipt to fill in a record.
          </Typography>

          <FormControlLabel
            control={
              <Switch
                checked={user.chatInsightsEnabled}
                onChange={(event) => update({ chatInsightsEnabled: event.target.checked })}
                disabled={mutation.isPending || !user.aiEnabled}
              />
            }
            label="Chat and insights"
          />
          <Typography variant="body2" color="text.secondary" sx={{ ml: 6 }}>
            Lets AI answer questions about your records and write spending summaries.
          </Typography>
        </FormGroup>

        <Alert severity="info" icon={false}>
          <Typography variant="body2">{AI_PRIVACY_NOTICE}</Typography>
          <Typography variant="body2" sx={{ mt: 1 }}>
            Read the{' '}
            <Link href="/#privacy-heading" underline="hover">
              privacy notice
            </Link>
            .
          </Typography>
        </Alert>
      </Stack>
    </SettingsSection>
  )
}
