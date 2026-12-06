import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined'
import { Box, Stack, Typography } from '@mui/material'
import { Money } from '../../../../shared/Money'

export function ChatPreview() {
  return (
    <Stack spacing={1.5}>
      <Box
        sx={{
          alignSelf: 'flex-end',
          maxWidth: '88%',
          px: 1.5,
          py: 1,
          borderRadius: 2,
          backgroundColor: 'primary.main',
          color: 'primary.contrastText',
        }}
      >
        <Typography variant="body2">How much did I spend on food this month?</Typography>
      </Box>

      <Box
        sx={{
          alignSelf: 'flex-start',
          maxWidth: '94%',
          px: 1.5,
          py: 1.25,
          borderRadius: 2,
          border: 1,
          borderColor: 'divider',
          backgroundColor: 'background.default',
        }}
      >
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mb: 0.75 }}>
          <AutoAwesomeOutlinedIcon aria-hidden sx={{ fontSize: 16, color: 'primary.main' }} />
          <Typography variant="caption" sx={{ color: 'primary.main', fontWeight: 700 }}>
            CoinTrail AI
          </Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary" component="p">
          You spent{' '}
          <Money
            component="span"
            minorUnits={96_000}
            currency="USD"
            showSign={false}
            variant="body2"
            sx={{ color: 'text.primary', fontWeight: 600 }}
          />{' '}
          on Food this month — about 30% of your total spending.
        </Typography>
      </Box>

      <Typography variant="caption" color="text.secondary">
        Example answer using sample data.
      </Typography>
    </Stack>
  )
}
