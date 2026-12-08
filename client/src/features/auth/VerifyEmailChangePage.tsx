import { Alert, Button, CircularProgress, Link, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import { confirmEmailChange } from './auth.api'
import { authErrorMessage } from './auth-errors'
import { useAuth } from './use-auth'
import { AuthPageLayout } from './AuthPageLayout'

export function VerifyEmailChangePage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const { user, applyUser } = useAuth()

  const confirmation = useQuery({
    queryKey: ['auth', 'verify-email-change', token],
    queryFn: async () => {
      if (!token) {
        throw new Error('This verification link is missing its token.')
      }

      const response = await confirmEmailChange({ token })

      if (user) {
        applyUser(response.data.user)
      }

      return response
    },
    enabled: Boolean(token),
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
  })

  const status = !token
    ? 'error'
    : confirmation.isPending
      ? 'working'
      : confirmation.isError
        ? 'error'
        : 'success'

  const message = token
    ? authErrorMessage(confirmation.error)
    : 'This verification link is missing its token.'

  return (
    <AuthPageLayout
      title="Confirm your new email"
      description="Your new address becomes active after this step."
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
            <Typography color="text.secondary">Confirming your new email…</Typography>
          </Stack>
        ) : null}

        {status === 'success' ? (
          <>
            <Alert severity="success">
              Your email has been changed. Use the new address the next time you sign in.
            </Alert>
            <Button
              component={RouterLink}
              to={user ? '/settings' : '/sign-in'}
              variant="contained"
              size="large"
            >
              {user ? 'Back to settings' : 'Go to sign in'}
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
              Need a new link? Sign in and request another email change from Settings.
            </Typography>
          </>
        ) : null}
      </Stack>
    </AuthPageLayout>
  )
}
