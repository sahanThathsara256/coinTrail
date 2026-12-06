import { Box } from '@mui/material'
import { HeroSection } from './components/HeroSection'
import { LandingHeader } from './components/LandingHeader'
import { PreviewShowcase } from './components/PreviewShowcase'
import { PrivacySection } from './components/PrivacySection'

export function LandingPage() {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        backgroundColor: 'background.default',
      }}
    >
      <LandingHeader />
      <Box component="main" sx={{ flex: 1 }}>
        <HeroSection />
        <PreviewShowcase />
        <PrivacySection />
      </Box>
    </Box>
  )
}
