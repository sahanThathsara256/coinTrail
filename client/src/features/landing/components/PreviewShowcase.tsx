import { Box, Container, Stack, Typography } from '@mui/material'
import { PreviewFrame } from './PreviewFrame'
import { BudgetsPreview } from './previews/BudgetsPreview'
import { ChatPreview } from './previews/ChatPreview'
import { RecordsPreview } from './previews/RecordsPreview'

export function PreviewShowcase() {
  return (
    <Box
      component="section"
      aria-labelledby="previews-heading"
      sx={{
        py: { xs: 8, md: 10 },
        backgroundColor: 'background.paper',
        borderTop: 1,
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <Container maxWidth="lg">
        <Stack spacing={1.5} sx={{ maxWidth: 640, mb: { xs: 4, md: 6 } }}>
          <Typography id="previews-heading" variant="h2">
            A clear view of your money
          </Typography>
          <Typography color="text.secondary">
            These product previews use sample data. Real screenshots will replace them as the app
            grows.
          </Typography>
        </Stack>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
            gap: 3,
            alignItems: 'stretch',
          }}
        >
          <PreviewFrame
            title="Records"
            label="Preview of the CoinTrail records list using sample data, showing income and expenses with categories and dates"
          >
            <RecordsPreview />
          </PreviewFrame>
          <PreviewFrame
            title="Budgets & goals"
            label="Preview of CoinTrail budgets and a savings goal using sample data, showing progress bars"
          >
            <BudgetsPreview />
          </PreviewFrame>
          <PreviewFrame
            title="Chat with AI"
            label="Preview of a CoinTrail AI chat using sample data, answering a question about food spending"
          >
            <ChatPreview />
          </PreviewFrame>
        </Box>
      </Container>
    </Box>
  )
}
