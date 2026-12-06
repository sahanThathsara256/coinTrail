import { Box, Paper, Stack, Typography, useTheme } from '@mui/material'
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts'
import { Money } from '../../../../shared/Money'
import { sampleExpenses, sampleIncome, sampleNet, sampleSpending } from '../../sample-data'

interface SummaryTileProps {
  label: string
  amount: number
  tone: string
}

function SummaryTile({ label, amount, tone }: SummaryTileProps) {
  return (
    <Paper variant="outlined" sx={{ minWidth: 0, p: 1.25, borderRadius: 2 }}>
      <Typography component="div" variant="caption" color="text.secondary" noWrap>
        {label}
      </Typography>
      <Money
        minorUnits={amount}
        currency="USD"
        variant="body2"
        sx={{ color: tone, fontSize: { xs: '0.75rem', sm: '0.8125rem' }, fontWeight: 700 }}
      />
    </Paper>
  )
}

export function DashboardPreview() {
  const theme = useTheme()
  const chartColors = theme.palette.chart
  const fallbackColor = theme.palette.primary.main
  const colorFor = (index: number) => chartColors[index % chartColors.length] ?? fallbackColor

  return (
    <Box>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 1.25,
        }}
      >
        <SummaryTile label="Income" amount={sampleIncome} tone="income.main" />
        <SummaryTile label="Expenses" amount={-sampleExpenses} tone="expense.main" />
        <SummaryTile
          label="Difference"
          amount={sampleNet}
          tone={sampleNet >= 0 ? 'income.main' : 'expense.main'}
        />
      </Box>

      <Typography variant="subtitle2" sx={{ mt: 2.5 }}>
        Spending by category
      </Typography>

      <Box sx={{ height: 168, mt: 0.5 }}>
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 320, height: 168 }}
        >
          <PieChart accessibilityLayer>
            <Pie
              data={[...sampleSpending]}
              dataKey="amount"
              nameKey="category"
              innerRadius="58%"
              outerRadius="88%"
              paddingAngle={2}
              stroke="none"
              isAnimationActive={false}
            >
              {sampleSpending.map((item, index) => (
                <Cell key={item.category} fill={colorFor(index)} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, minmax(0, 1fr))' },
          columnGap: 1.5,
          rowGap: 0.75,
          mt: 0.5,
        }}
      >
        {sampleSpending.map((item, index) => (
          <Stack
            key={item.category}
            direction="row"
            spacing={0.75}
            sx={{ alignItems: 'center', minWidth: 0 }}
          >
            <Box
              aria-hidden
              sx={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                backgroundColor: colorFor(index),
                flexShrink: 0,
              }}
            />
            <Typography variant="caption" color="text.secondary" noWrap sx={{ flex: 1 }}>
              {item.category}
            </Typography>
            <Money
              minorUnits={-item.amount}
              currency="USD"
              showSign={false}
              variant="caption"
              sx={{ color: 'text.secondary' }}
            />
          </Stack>
        ))}
      </Box>
    </Box>
  )
}
