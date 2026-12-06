import { Alert, Button, Link, Stack, TextField, Typography } from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import { resetPassword } from './auth.api'
import { authErrorMessage } from './auth-errors'
import { AuthPageLayout } from './AuthPageLayout'

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [mismatch, setMismatch] = useState(false)

  const resetMutation = useMutation({
    mutationFn: resetPassword,
  })

  const footer = (
    <Typography variant="body2" color="text.secondary">
      <Link component={RouterLink} to="/sign-in">
        Back to sign in
      </Link>
    </Typography>
  )

  if (!token) {
    return (
      <AuthPageLayout
        title="Reset link is incomplete"
        description="This password reset link is missing its token."
        footer={footer}
      >
        <Stack spacing={2.5}>
          <Alert severity="error" role="alert">
            Open the link from your email again, or request a new one.
          </Alert>
          <Button component={RouterLink} to="/forgot-password" variant="contained" size="large">
            Request a new link
          </Button>
        </Stack>
      </AuthPageLayout>
    )
  }

  if (resetMutation.isSuccess) {
    return (
      <AuthPageLayout
        title="Password changed"
        description="Your new password is ready to use."
        footer={footer}
      >
        <Stack spacing={2.5}>
          <Alert severity="success">Your password has been changed.</Alert>
          <Button component={RouterLink} to="/sign-in" variant="contained" size="large">
            Go to sign in
          </Button>
        </Stack>
      </AuthPageLayout>
    )
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (password !== confirmPassword) {
      setMismatch(true)
      return
    }

    setMismatch(false)
    resetMutation.mutate({ token, password })
  }

  return (
    <AuthPageLayout
      title="Choose a new password"
      description="Use at least 8 characters."
      footer={footer}
    >
      <Stack component="form" spacing={2.5} onSubmit={handleSubmit}>
        {mismatch ? (
          <Alert severity="error" role="alert">
            The passwords do not match.
          </Alert>
        ) : null}

        {resetMutation.isError ? (
          <>
            <Alert severity="error" role="alert">
              {authErrorMessage(resetMutation.error)}
            </Alert>
            <Button component={RouterLink} to="/forgot-password" variant="outlined">
              Request a new link
            </Button>
          </>
        ) : null}

        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          helperText="Use at least 8 characters."
          required
          fullWidth
          autoFocus
          slotProps={{ htmlInput: { minLength: 8, maxLength: 72 } }}
        />
        <TextField
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          required
          fullWidth
          slotProps={{ htmlInput: { minLength: 8, maxLength: 72 } }}
        />
        <Button type="submit" variant="contained" size="large" disabled={resetMutation.isPending}>
          {resetMutation.isPending ? 'Saving…' : 'Reset password'}
        </Button>
      </Stack>
    </AuthPageLayout>
  )
}
