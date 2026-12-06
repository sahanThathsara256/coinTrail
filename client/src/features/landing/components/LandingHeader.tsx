import { AppBar, Button, Container, Stack, Toolbar } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'
import { useAuth } from '../../../features/auth/use-auth'
import { Logo } from '../../../shared/Logo'

export function LandingHeader() {
  const { user } = useAuth()

  return (
    <AppBar position="sticky" component="header">
      <Container maxWidth="lg">
        <Toolbar
          disableGutters
          sx={{
            minHeight: { xs: 64, md: 72 },
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          <Logo />
          <Stack direction="row" spacing={{ xs: 0.5, sm: 1 }} sx={{ alignItems: 'center' }}>
            {user ? (
              <Button
                component={RouterLink}
                to="/dashboard"
                variant="contained"
                sx={{ px: { xs: 1.5, sm: 2.5 } }}
              >
                Go to dashboard
              </Button>
            ) : (
              <>
                <Button
                  component={RouterLink}
                  to="/sign-in"
                  color="inherit"
                  sx={{ px: { xs: 1.25, sm: 2.5 } }}
                >
                  Sign in
                </Button>
                <Button
                  component={RouterLink}
                  to="/sign-up"
                  variant="contained"
                  sx={{ px: { xs: 1.25, sm: 2.5 } }}
                >
                  Sign up
                </Button>
              </>
            )}
          </Stack>
        </Toolbar>
      </Container>
    </AppBar>
  )
}
