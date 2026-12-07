import { AppBar, Box, Button, Container, Paper, Stack, Toolbar, Typography } from '@mui/material'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { Logo } from '../../shared/Logo'
import { useAuth } from '../auth/use-auth'

export function DashboardPage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const firstName = user?.name.split(' ')[0] ?? 'there'

  const handleSignOut = () => {
    // Leave the guarded route first so the route guard cannot redirect to sign-in.
    navigate('/', { replace: true })
    void signOut()
  }

  return (
    <Box sx={{ minHeight: '100vh', backgroundColor: 'background.default' }}>
      <AppBar position="sticky" component="header">
        <Container maxWidth="lg">
          <Toolbar
            disableGutters
            sx={{ minHeight: { xs: 64, md: 72 }, justifyContent: 'space-between', gap: 2 }}
          >
            <Logo />
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ display: { xs: 'none', sm: 'block' } }}
              >
                {user?.name}
              </Typography>
              <Button color="inherit" onClick={handleSignOut}>
                Sign out
              </Button>
            </Stack>
          </Toolbar>
        </Container>
      </AppBar>

      <Box component="main">
        <Container maxWidth="lg" sx={{ py: { xs: 5, md: 8 } }}>
          <Stack spacing={1.5} sx={{ mb: 4 }}>
            <Typography variant="overline" color="primary">
              Dashboard
            </Typography>
            <Typography variant="h1" component="h1">
              Welcome, {firstName}
            </Typography>
            <Typography color="text.secondary">
              You are signed in as {user?.email}. Your account and session are ready.
            </Typography>
          </Stack>

          <Paper sx={{ p: { xs: 3, sm: 4 }, maxWidth: 720 }}>
            <Stack spacing={2}>
              <Typography variant="h3" component="h2">
                Your money view is next
              </Typography>
              <Typography color="text.secondary">
                Records, budgets, goals, reports, and AI insights will appear here as each feature
                is built. Nothing is shown until it is backed by your real data.
              </Typography>
              <Box>
                <Button variant="outlined" onClick={handleSignOut}>
                  Sign out
                </Button>
              </Box>
            </Stack>
          </Paper>

          <Paper sx={{ p: { xs: 3, sm: 4 }, mt: 3, maxWidth: 720 }}>
            <Stack spacing={2}>
              <Typography variant="h3" component="h2">
                Delete your account
              </Typography>
              <Typography color="text.secondary">
                Permanently remove your account and all of your data. This cannot be undone.
              </Typography>
              <Box>
                <Button
                  component={RouterLink}
                  to="/delete-account"
                  color="error"
                  variant="outlined"
                >
                  Delete account
                </Button>
              </Box>
            </Stack>
          </Paper>
        </Container>
      </Box>
    </Box>
  )
}
