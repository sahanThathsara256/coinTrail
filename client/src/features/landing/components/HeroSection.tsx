import ArrowForwardOutlinedIcon from '@mui/icons-material/ArrowForwardOutlined'
import { Box, Button, Container, Stack, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'
import { useAuth } from '../../../features/auth/use-auth'
import { DashboardPreview } from './previews/DashboardPreview'
import { PreviewFrame } from './PreviewFrame'

export function HeroSection() {
  const { user } = useAuth()

  return (
    <Container
      maxWidth="lg"
      component="section"
      aria-labelledby="hero-heading"
      sx={{ pt: { xs: 6, md: 10 }, pb: { xs: 8, md: 12 } }}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 1.05fr)' },
          gap: { xs: 6, md: 8 },
          alignItems: 'center',
        }}
      >
        <Box>
          <Typography variant="overline" color="primary">
            AI-assisted money tracking
          </Typography>
          <Typography id="hero-heading" variant="h1" sx={{ mt: 1.5, color: 'text.primary' }}>
            Know where every coin goes.
          </Typography>
          <Typography
            variant="h6"
            component="p"
            sx={{
              mt: 3,
              maxWidth: 540,
              color: 'text.secondary',
              fontWeight: 400,
              lineHeight: 1.6,
            }}
          >
            Track income and expenses, set budgets and savings goals, and ask AI questions about
            your own spending — all in one calm place.
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: 4 }}>
            {user ? (
              <Button
                component={RouterLink}
                to="/dashboard"
                variant="contained"
                size="large"
                endIcon={<ArrowForwardOutlinedIcon />}
              >
                Go to dashboard
              </Button>
            ) : (
              <>
                <Button
                  component={RouterLink}
                  to="/sign-up"
                  variant="contained"
                  size="large"
                  endIcon={<ArrowForwardOutlinedIcon />}
                >
                  Sign up
                </Button>
                <Button component={RouterLink} to="/sign-in" variant="outlined" size="large">
                  Sign in
                </Button>
              </>
            )}
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 3 }}>
            Your records stay private to your account, and AI features can be turned off.
          </Typography>
        </Box>

        <PreviewFrame
          title="Dashboard"
          label="Preview of the CoinTrail dashboard using sample data, showing income, expenses, difference, and spending by category"
        >
          <DashboardPreview />
        </PreviewFrame>
      </Box>
    </Container>
  )
}
