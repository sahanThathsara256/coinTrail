import { Box, Button, Stack, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'
import { AppShell } from '../../shared/AppShell'
import { AiPrivacySection } from './AiPrivacySection'
import { CategoriesSection } from './CategoriesSection'
import { PasswordSection } from './PasswordSection'
import { PreferencesSection } from './PreferencesSection'
import { ProfileSection } from './ProfileSection'
import { SettingsSection } from './SettingsSection'

export function SettingsPage() {
  return (
    <AppShell title="Settings">
      <Stack spacing={3}>
        <Typography color="text.secondary">
          Manage your profile, sign-in, preferences, categories, and AI privacy.
        </Typography>

        <ProfileSection />
        <PasswordSection />
        <PreferencesSection />
        <CategoriesSection />
        <AiPrivacySection />

        <SettingsSection
          title="Data and account"
          description="Your records belong to you. Export is coming in a later update."
        >
          <Stack spacing={2.5}>
            <Box>
              <Button variant="outlined" disabled>
                Export records as CSV
              </Button>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                CSV import and export are not part of this release yet.
              </Typography>
            </Box>
            <Box>
              <Button component={RouterLink} to="/delete-account" variant="outlined" color="error">
                Delete account
              </Button>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                Permanently delete your account and every record, budget, goal, and rule in it.
              </Typography>
            </Box>
          </Stack>
        </SettingsSection>
      </Stack>
    </AppShell>
  )
}
