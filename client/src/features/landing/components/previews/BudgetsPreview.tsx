import { Box, Divider, LinearProgress, Stack, Typography } from '@mui/material'
import { Money } from '../../../../shared/Money'
import { sampleBudgets, sampleGoal } from '../../sample-data'

function progressColor(ratio: number) {
  if (ratio >= 1) {
    return 'error.main'
  }
  if (ratio >= 0.8) {
    return 'warning.main'
  }
  return 'primary.main'
}

export function BudgetsPreview() {
  const goalRatio = sampleGoal.saved / sampleGoal.target
  const goalPercent = Math.round(goalRatio * 100)

  return (
    <Box>
      <Stack spacing={1.75}>
        {sampleBudgets.map((budget) => {
          const ratio = budget.spent / budget.limit
          const percent = Math.round(ratio * 100)

          return (
            <Box key={budget.category}>
              <Stack
                direction="row"
                spacing={1}
                sx={{ alignItems: 'center', justifyContent: 'space-between' }}
              >
                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                  {budget.category}
                </Typography>
                <Stack direction="row" spacing={0.5} sx={{ alignItems: 'baseline' }}>
                  <Money
                    minorUnits={budget.spent}
                    currency="USD"
                    showSign={false}
                    variant="caption"
                    sx={{ color: 'text.secondary' }}
                  />
                  <Typography variant="caption" color="text.secondary">
                    of
                  </Typography>
                  <Money
                    minorUnits={budget.limit}
                    currency="USD"
                    showSign={false}
                    variant="caption"
                    sx={{ color: 'text.secondary' }}
                  />
                </Stack>
              </Stack>
              <LinearProgress
                variant="determinate"
                value={Math.min(percent, 100)}
                aria-label={`${budget.category} budget: ${percent}% used`}
                sx={{
                  mt: 0.75,
                  '& .MuiLinearProgress-bar': { backgroundColor: progressColor(ratio) },
                }}
              />
            </Box>
          )
        })}
      </Stack>

      <Divider sx={{ my: 2 }} />

      <Box>
        <Stack
          direction="row"
          spacing={1}
          sx={{ alignItems: 'baseline', justifyContent: 'space-between' }}
        >
          <Typography variant="body2" sx={{ fontWeight: 500 }}>
            {sampleGoal.name}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {goalPercent}%
          </Typography>
        </Stack>
        <LinearProgress
          variant="determinate"
          value={goalRatio * 100}
          aria-label={`${sampleGoal.name}: ${goalPercent}% saved`}
          sx={{ mt: 0.75 }}
        />
        <Stack direction="row" spacing={0.5} sx={{ mt: 0.5, alignItems: 'baseline' }}>
          <Money
            minorUnits={sampleGoal.saved}
            currency="USD"
            showSign={false}
            variant="caption"
            sx={{ color: 'text.secondary' }}
          />
          <Typography variant="caption" color="text.secondary">
            of
          </Typography>
          <Money
            minorUnits={sampleGoal.target}
            currency="USD"
            showSign={false}
            variant="caption"
            sx={{ color: 'text.secondary' }}
          />
        </Stack>
      </Box>
    </Box>
  )
}
