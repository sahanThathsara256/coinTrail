import { Alert, Button, Link, Stack, TextField, Typography } from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { forgotPassword } from './auth.api'
import { authErrorMessage } from './auth-errors'
import { AuthPageLayout } from './AuthPageLayout'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null)

  const forgotMutation = useMutation({
    mutationFn: forgotPassword,
    onSuccess: (_response, variables) => {
      setSubmittedEmail(variables.email)
    },
  })

  const footer = (
    <Typography variant="body2" color="text.secondary">
      Remembered it?{' '}
      <Link component={RouterLink} to="/sign-in">
        Back to sign in
      </Link>
    </Typography>
  )

  if (submittedEmail) {
    return (
      <AuthPageLayout
        title="Check your inbox"
        description={`If an account exists for ${submittedEmail}, we sent a password reset link.`}
        footer={footer}
      >
        <Stack spacing={2.5}>
          <Alert severity="info">
            Follow the link in the email to choose a new password. If you do not see it, check your
            spam folder.
          </Alert>
          <Button component={RouterLink} to="/sign-in" variant="contained" size="large">
            Back to sign in
          </Button>
          <Button type="button" variant="outlined" onClick={() => setSubmittedEmail(null)}>
            Use a different email
          </Button>
        </Stack>
      </AuthPageLayout>
    )
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    forgotMutation.mutate({ email: email.trim() })
  }

  return (
    <AuthPageLayout
      title="Forgot your password?"
      description="Enter your email and we will send you a link to choose a new password."
      footer={footer}
    >
      <Stack component="form" spacing={2.5} onSubmit={handleSubmit}>
        {forgotMutation.isError ? (
          <Alert severity="error" role="alert">
            {authErrorMessage(forgotMutation.error)}
          </Alert>
        ) : null}

        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          fullWidth
          autoFocus
        />
        <Button type="submit" variant="contained" size="large" disabled={forgotMutation.isPending}>
          {forgotMutation.isPending ? 'Sending…' : 'Send reset link'}
        </Button>
      </Stack>
    </AuthPageLayout>
  )
}
