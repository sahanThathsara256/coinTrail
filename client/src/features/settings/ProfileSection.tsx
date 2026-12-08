import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { authErrorMessage } from '../auth/auth-errors'
import { requestEmailChange, updateSettings } from '../auth/auth.api'
import { useAuth } from '../auth/use-auth'
import { SettingsSection } from './SettingsSection'

export function ProfileSection() {
  const { user, applyUser } = useAuth()
  const [name, setName] = useState(user?.name ?? '')
  const [notice, setNotice] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')

  const nameMutation = useMutation({
    mutationFn: updateSettings,
    onSuccess: (response) => {
      applyUser(response.data.user)
      setNotice('Your name has been updated.')
    },
  })

  const emailMutation = useMutation({
    mutationFn: requestEmailChange,
    onSuccess: () => {
      setDialogOpen(false)
      setNewEmail('')
      setCurrentPassword('')
      setNotice('Check the new email address for a link to confirm the change.')
    },
  })

  const saveName = (event: FormEvent) => {
    event.preventDefault()
    setNotice(null)
    nameMutation.mutate({ name: name.trim() })
  }

  const submitEmailChange = (event: FormEvent) => {
    event.preventDefault()
    emailMutation.reset()

    emailMutation.mutate({
      newEmail: newEmail.trim(),
      ...(user?.hasPassword ? { currentPassword } : {}),
    })
  }

  if (!user) {
    return null
  }

  return (
    <SettingsSection title="Profile" description="Your name and the email address used to sign in.">
      <Stack spacing={2.5}>
        {notice ? <Alert severity="success">{notice}</Alert> : null}
        {nameMutation.isError ? (
          <Alert severity="error">{authErrorMessage(nameMutation.error)}</Alert>
        ) : null}

        <Stack component="form" spacing={2} onSubmit={saveName} sx={{ maxWidth: 480 }}>
          <TextField
            label="Name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            fullWidth
          />
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <Button
              type="submit"
              variant="contained"
              disabled={nameMutation.isPending || name.trim() === user.name}
            >
              Save name
            </Button>
          </Stack>
        </Stack>

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
        >
          <Stack spacing={0.5}>
            <Typography variant="body2" color="text.secondary">
              Email
            </Typography>
            <Typography>{user.email}</Typography>
          </Stack>
          <Button variant="outlined" onClick={() => setDialogOpen(true)}>
            Change email
          </Button>
        </Stack>

        <Typography variant="body2" color="text.secondary">
          A profile photo can be added once file storage is connected.
        </Typography>
      </Stack>

      <Dialog
        open={dialogOpen}
        onClose={() => (emailMutation.isPending ? undefined : setDialogOpen(false))}
        fullWidth
        maxWidth="xs"
      >
        <Stack component="form" onSubmit={submitEmailChange}>
          <DialogTitle>Change email</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2.5}>
              {emailMutation.isError ? (
                <Alert severity="error">{authErrorMessage(emailMutation.error)}</Alert>
              ) : null}
              <Typography color="text.secondary">
                We will send a verification link to the new address. Your current email stays active
                until you confirm it.
              </Typography>
              <TextField
                label="New email"
                type="email"
                value={newEmail}
                onChange={(event) => setNewEmail(event.target.value)}
                autoComplete="email"
                required
                fullWidth
                autoFocus
              />
              {user.hasPassword ? (
                <TextField
                  label="Current password"
                  type="password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                  fullWidth
                />
              ) : null}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialogOpen(false)} disabled={emailMutation.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={emailMutation.isPending}>
              {emailMutation.isPending ? 'Sending…' : 'Send verification link'}
            </Button>
          </DialogActions>
        </Stack>
      </Dialog>
    </SettingsSection>
  )
}
