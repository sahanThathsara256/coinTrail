import { Box, Divider, Stack, Typography } from '@mui/material'
import { Money } from '../../../../shared/Money'
import { sampleRecords } from '../../sample-data'

export function RecordsPreview() {
  return (
    <Stack divider={<Divider flexItem />} spacing={0}>
      {sampleRecords.map((record) => (
        <Stack
          key={record.id}
          direction="row"
          spacing={1.5}
          sx={{ alignItems: 'center', py: 1.25 }}
        >
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
              {record.title}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {record.category} · {record.date}
            </Typography>
          </Box>
          <Money
            minorUnits={record.amount}
            currency="USD"
            variant="body2"
            sx={{
              color: record.amount > 0 ? 'income.main' : 'expense.main',
              fontWeight: 600,
            }}
          />
        </Stack>
      ))}
    </Stack>
  )
}
