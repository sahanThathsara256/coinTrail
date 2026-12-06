import { Box, Container, Paper, Stack, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { Logo } from '../../shared/Logo'

interface AuthPageLayoutProps {
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
}

export function AuthPageLayout({ title, description, children, footer }: AuthPageLayoutProps) {
  return (
    <Box sx={{ minHeight: '100vh', backgroundColor: 'background.default' }}>
      <Container maxWidth="sm" sx={{ pt: { xs: 3, sm: 4 }, pb: 2 }}>
        <Logo />
      </Container>
      <Box component="main" sx={{ px: 2, pb: 6 }}>
        <Paper sx={{ maxWidth: 480, mx: 'auto', p: { xs: 3, sm: 4 } }}>
          <Stack spacing={1} sx={{ mb: 3 }}>
            <Typography variant="h2" component="h1">
              {title}
            </Typography>
            {description ? <Typography color="text.secondary">{description}</Typography> : null}
          </Stack>
          {children}
          {footer ? <Box sx={{ mt: 3, textAlign: 'center' }}>{footer}</Box> : null}
        </Paper>
      </Box>
    </Box>
  )
}
