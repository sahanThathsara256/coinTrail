import { Alert, Box, Button, Link, Stack, TextField, Typography } from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link as RouterLink, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { resendVerification } from './auth.api'
import { authErrorMessage, isEmailNotVerified } from './auth-errors'
import { AuthPageLayout } from './AuthPageLayout'
import { GoogleSignIn } from './GoogleSignIn'
import { useAuth } from './use-auth'

function redirectTarget(state: unknown): string {
  if (
    state &&
    typeof state === 'object' &&
    'from' in state &&
    typeof state.from === 'string' &&
    state.from.startsWith('/')
  ) {
    return state.from
  }

  return '/dashboard'
}

export function SignInPage() {
  const { user, signIn, signInWithGoogle } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const target = redirectTarget(location.state)

  const signInMutation = useMutation({
    mutationFn: signIn,
    onSuccess: () => {
      navigate(target, { replace: true })
    },
  })

  const googleMutation = useMutation({
    mutationFn: signInWithGoogle,
    onSuccess: () => {
      navigate(target, { replace: true })
    },
  })

  const resendMutation = useMutation({
    mutationFn: () => resendVerification({ email: email.trim() }),
  })

  if (user) {
    return <Navigate to={target} replace />
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    signInMutation.mutate({ email: email.trim(), password })
  }

  return (
    <AuthPageLayout
      title="Welcome back"
      description="Sign in to open your dashboard."
      footer={
        <Typography variant="body2" color="text.secondary">
          New to CoinTrail?{' '}
          <Link component={RouterLink} to="/sign-up">
            Create an account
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
          {signInMutation.isError ? (
            <Alert severity="error" role="alert">
              {authErrorMessage(signInMutation.error)}
            </Alert>
          ) : null}

          {isEmailNotVerified(signInMutation.error) ? (
            <Button
              type="button"
              variant="outlined"
              onClick={() => resendMutation.mutate()}
              disabled={resendMutation.isPending || email.trim().length === 0}
            >
              {resendMutation.isPending ? 'Sending…' : 'Resend verification email'}
            </Button>
          ) : null}

          {resendMutation.isSuccess ? (
            <Alert severity="info">
              If that email needs verification, a new link is on its way.
            </Alert>
          ) : null}

          {resendMutation.isError ? (
            <Alert severity="error" role="alert">
              {authErrorMessage(resendMutation.error)}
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
          <TextField
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            fullWidth
          />
          <Box sx={{ textAlign: 'right', mt: -1 }}>
            <Link component={RouterLink} to="/forgot-password" variant="body2">
              Forgot password?
            </Link>
          </Box>
          <Button
            type="submit"
            variant="contained"
            size="large"
            disabled={signInMutation.isPending}
          >
            {signInMutation.isPending ? 'Signing in…' : 'Sign in'}
          </Button>
        </Stack>
      </Stack>
    </AuthPageLayout>
  )
}
