import { Alert, Button, CircularProgress, Link, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import { verifyEmail } from './auth.api'
import { authErrorMessage } from './auth-errors'
import { AuthPageLayout } from './AuthPageLayout'

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')

  const verification = useQuery({
    queryKey: ['auth', 'verify-email', token],
    queryFn: async () => {
      if (!token) {
        throw new Error('This verification link is missing its token.')
      }

      return verifyEmail({ token })
    },
    enabled: Boolean(token),
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
  })

  const status = !token
    ? 'error'
    : verification.isPending
      ? 'working'
      : verification.isError
        ? 'error'
        : 'success'

  const message = token
    ? authErrorMessage(verification.error)
    : 'This verification link is missing its token.'

  return (
    <AuthPageLayout
      title="Verify your email"
      description="One quick step to finish setting up your account."
      footer={
        <Typography variant="body2" color="text.secondary">
          <Link component={RouterLink} to="/">
            Back to CoinTrail
          </Link>
        </Typography>
      }
    >
      <Stack spacing={2.5}>
        {status === 'working' ? (
          <Stack spacing={2} sx={{ alignItems: 'center', py: 2 }} role="status" aria-live="polite">
            <CircularProgress />
            <Typography color="text.secondary">Checking your verification link…</Typography>
          </Stack>
        ) : null}

        {status === 'success' ? (
          <>
            <Alert severity="success">
              Your email is verified. You can sign in and start using CoinTrail.
            </Alert>
            <Button component={RouterLink} to="/sign-in" variant="contained" size="large">
              Go to sign in
            </Button>
          </>
        ) : null}

        {status === 'error' ? (
          <>
            <Alert severity="error" role="alert">
              {message}
            </Alert>
            <Button component={RouterLink} to="/sign-in" variant="contained" size="large">
              Go to sign in
            </Button>
            <Typography variant="body2" color="text.secondary">
              Need a new link? Sign in with your email to request another one.
            </Typography>
          </>
        ) : null}
      </Stack>
    </AuthPageLayout>
  )
}
