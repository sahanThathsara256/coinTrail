import { Alert, Button, Link, Stack, TextField, Typography } from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { authErrorMessage } from './auth-errors'
import { AuthPageLayout } from './AuthPageLayout'
import { useAuth } from './use-auth'

export function DeleteAccountPage() {
  const { user, deleteAccount, clearSession } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')

  const confirmed = user !== null && email.trim().toLowerCase() === user.email.toLowerCase()

  const mutation = useMutation({
    mutationFn: () => deleteAccount({ email: email.trim() }),
  })

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!confirmed) {
      return
    }

    mutation.mutate()
  }

  if (mutation.isSuccess) {
    return (
      <AuthPageLayout
        title="Account deleted"
        description="Your CoinTrail account and all of your data have been deleted. You can create a new account any time."
      >
        <Button
          variant="contained"
          size="large"
          fullWidth
          onClick={() => {
            // The server session is already gone; drop the cached one and leave the page.
            clearSession()
            navigate('/sign-in', { replace: true })
          }}
        >
          Go to sign in
        </Button>
      </AuthPageLayout>
    )
  }

  return (
    <AuthPageLayout
      title="Delete account"
      description="This permanently deletes your CoinTrail account and all of your data, including your records, budgets, goals, and settings. It cannot be undone."
      footer={
        <Typography variant="body2" color="text.secondary">
          <Link component={RouterLink} to="/dashboard">
            Back to dashboard
          </Link>
        </Typography>
      }
    >
      <Stack component="form" spacing={2.5} onSubmit={handleSubmit}>
        {mutation.isError ? (
          <Alert severity="error" role="alert">
            {authErrorMessage(mutation.error)}
          </Alert>
        ) : null}

        <Typography variant="body2" color="text.secondary">
          To confirm, type <strong>{user?.email}</strong> below.
        </Typography>

        <TextField
          label="Email"
          type="email"
          autoComplete="off"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          fullWidth
          autoFocus
        />

        <Button
          type="submit"
          color="error"
          variant="contained"
          size="large"
          disabled={!confirmed || mutation.isPending}
        >
          {mutation.isPending ? 'Deleting…' : 'Delete my account'}
        </Button>
      </Stack>
    </AuthPageLayout>
  )
}
