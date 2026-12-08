import { Alert, Button, Stack, TextField, Typography } from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { changePassword } from '../auth/auth.api'
import { authErrorMessage } from '../auth/auth-errors'
import { useAuth } from '../auth/use-auth'
import { SettingsSection } from './SettingsSection'

export function PasswordSection() {
  const { user } = useAuth()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setNotice(user?.hasPassword ? 'Your password has been changed.' : 'A password has been set.')
    },
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setFormError(null)
    setNotice(null)
    mutation.reset()

    if (newPassword !== confirmPassword) {
      setFormError('The new passwords do not match.')
      return
    }

    mutation.mutate({
      ...(user?.hasPassword ? { currentPassword } : {}),
      newPassword,
    })
  }

  if (!user) {
    return null
  }

  return (
    <SettingsSection
      title="Password"
      description={
        user.hasPassword
          ? 'Use at least 8 characters. You stay signed in on this device.'
          : 'Your account was created with Google. Set a password to sign in with email too.'
      }
    >
      <Stack component="form" spacing={2} onSubmit={submit} sx={{ maxWidth: 480 }}>
        {notice ? <Alert severity="success">{notice}</Alert> : null}
        {formError ? <Alert severity="error">{formError}</Alert> : null}
        {mutation.isError ? (
          <Alert severity="error">{authErrorMessage(mutation.error)}</Alert>
        ) : null}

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

        <TextField
          label={user.hasPassword ? 'New password' : 'Password'}
          type="password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          autoComplete="new-password"
          helperText="8–72 characters."
          required
          fullWidth
        />

        <TextField
          label="Confirm new password"
          type="password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          autoComplete="new-password"
          required
          fullWidth
        />

        <Stack direction="row" spacing={1.5}>
          <Button
            type="submit"
            variant="contained"
            disabled={mutation.isPending || !newPassword || !confirmPassword}
          >
            {user.hasPassword ? 'Change password' : 'Set password'}
          </Button>
        </Stack>

        {!user.hasPassword ? (
          <Typography variant="body2" color="text.secondary">
            Google sign-in keeps working after you set a password.
          </Typography>
        ) : null}
      </Stack>
    </SettingsSection>
  )
}
