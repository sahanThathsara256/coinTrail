import { Alert, Button, Link, Stack, TextField, Typography } from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link as RouterLink, Navigate } from 'react-router-dom'
import { resendVerification } from './auth.api'
import { authErrorMessage } from './auth-errors'
import { AuthPageLayout } from './AuthPageLayout'
import { GoogleSignIn } from './GoogleSignIn'
import { useAuth } from './use-auth'

export function SignUpPage() {
  const { user, signUp, signInWithGoogle } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null)

  const signUpMutation = useMutation({
    mutationFn: signUp,
    onSuccess: (_message, variables) => {
      setSubmittedEmail(variables.email)
    },
  })

  const googleMutation = useMutation({
    mutationFn: signInWithGoogle,
  })

  const resendMutation = useMutation({
    mutationFn: (address: string) => resendVerification({ email: address }),
  })

  if (user) {
    return <Navigate to="/dashboard" replace />
  }

  if (submittedEmail) {
    return (
      <AuthPageLayout
        title="Check your inbox"
        description={`We sent a verification link to ${submittedEmail}.`}
        footer={
          <Typography variant="body2" color="text.secondary">
            Wrong address?{' '}
            <Link component="button" type="button" onClick={() => setSubmittedEmail(null)}>
              Use a different email
            </Link>
          </Typography>
        }
      >
        <Stack spacing={2.5}>
          <Alert severity="success">
            Verify your email address, then sign in to finish creating your account.
          </Alert>
          {resendMutation.isSuccess ? (
            <Alert severity="info">A new verification link is on its way.</Alert>
          ) : null}
          {resendMutation.isError ? (
            <Alert severity="error" role="alert">
              {authErrorMessage(resendMutation.error)}
            </Alert>
          ) : null}
          <Button component={RouterLink} to="/sign-in" variant="contained" size="large">
            Go to sign in
          </Button>
          <Button
            type="button"
            variant="outlined"
            onClick={() => resendMutation.mutate(submittedEmail)}
            disabled={resendMutation.isPending}
          >
            {resendMutation.isPending ? 'Sending…' : 'Resend verification email'}
          </Button>
        </Stack>
      </AuthPageLayout>
    )
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    signUpMutation.mutate({ name: name.trim(), email: email.trim(), password })
  }

  return (
    <AuthPageLayout
      title="Create your account"
      description="Track income and expenses, set budgets, and ask AI about your own spending."
      footer={
        <Typography variant="body2" color="text.secondary">
          Already have an account?{' '}
          <Link component={RouterLink} to="/sign-in">
            Sign in
          </Link>
        </Typography>
      }
    >
      <Stack spacing={2.5}>
        <GoogleSignIn onCredential={(credential) => googleMutation.mutate(credential)} />

        {googleMutation.isError ? (
          <Alert severity="error" role="alert">
            {authErrorMessage(googleMutation.error)}
          </Alert>
        ) : null}

        <Stack component="form" spacing={2.5} onSubmit={handleSubmit}>
          {signUpMutation.isError ? (
            <Alert severity="error" role="alert">
              {authErrorMessage(signUpMutation.error)}
            </Alert>
          ) : null}

          <TextField
            label="Name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            fullWidth
            autoFocus
          />
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            fullWidth
          />
          <TextField
            label="Password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            helperText="Use at least 8 characters."
            required
            fullWidth
            slotProps={{ htmlInput: { minLength: 8, maxLength: 72 } }}
          />
          <Button
            type="submit"
            variant="contained"
            size="large"
            disabled={signUpMutation.isPending}
          >
            {signUpMutation.isPending ? 'Creating account…' : 'Sign up'}
          </Button>
        </Stack>
      </Stack>
    </AuthPageLayout>
  )
}
