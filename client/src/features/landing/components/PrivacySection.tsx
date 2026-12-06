import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined'
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined'
import LockOutlinedIcon from '@mui/icons-material/LockOutlined'
import ToggleOnOutlinedIcon from '@mui/icons-material/ToggleOnOutlined'
import { Box, Container, Stack, Typography } from '@mui/material'
import type { ReactNode } from 'react'

interface PrivacyPointProps {
  icon: ReactNode
  title: string
  description: string
}

function PrivacyPoint({ icon, title, description }: PrivacyPointProps) {
  return (
    <Stack direction="row" spacing={2} sx={{ alignItems: 'flex-start' }}>
      <Box
        aria-hidden
        sx={{
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
          width: 40,
          height: 40,
          borderRadius: 2,
          backgroundColor: 'action.hover',
          color: 'primary.main',
        }}
      >
        {icon}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="subtitle1">{title}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, lineHeight: 1.65 }}>
          {description}
        </Typography>
      </Box>
    </Stack>
  )
}

export function PrivacySection() {
  return (
    <Box component="section" aria-labelledby="privacy-heading" sx={{ py: { xs: 8, md: 10 } }}>
      <Container maxWidth="lg">
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 0.9fr) minmax(0, 1.1fr)' },
            gap: { xs: 4, md: 8 },
          }}
        >
          <Box>
            <Typography id="privacy-heading" variant="h2">
              Your data stays yours
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 2, lineHeight: 1.7 }}>
              CoinTrail is built so your records belong to you. Here is how your data and AI work
              together, in plain words.
            </Typography>
          </Box>

          <Stack spacing={2.5}>
            <PrivacyPoint
              icon={<LockOutlinedIcon />}
              title="Only you can see your records"
              description="Every record belongs to your account. CoinTrail checks the signed-in user on every request."
            />
            <PrivacyPoint
              icon={<AutoAwesomeOutlinedIcon />}
              title="AI sees only what it needs"
              description="Your name and email are never sent to an AI provider. Each feature sends only the details it needs, like an amount or a category."
            />
            <PrivacyPoint
              icon={<ToggleOnOutlinedIcon />}
              title="You stay in control"
              description="AI features can be turned off in Settings. Nothing AI suggests is saved until you confirm it."
            />
            <PrivacyPoint
              icon={<DeleteOutlineOutlinedIcon />}
              title="A 30-day trash bin"
              description="Deleted records stay in the trash for 30 days. After that, they and any attached receipt files are removed for good."
            />
          </Stack>
        </Box>
      </Container>
    </Box>
  )
}
