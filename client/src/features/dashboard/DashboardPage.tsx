import AddOutlinedIcon from '@mui/icons-material/AddOutlined'
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined'
import {
  Alert,
  Box,
  Button,
  LinearProgress,
  Paper,
  Skeleton,
  Stack,
  Typography,
  useTheme,
} from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link as RouterLink, useLocation } from 'react-router-dom'
import type { Budget } from '../../api/generated'
import { ApiError } from '../../shared/api'
import { AppShell } from '../../shared/AppShell'
import { formatMoney } from '../../shared/format-money'
import { todayDateOnly } from '../../shared/time-period'
import { useTimePeriod } from '../../shared/use-time-period'
import { useAuth } from '../auth/use-auth'
import { getBudgets } from '../budgets/budgets.api'
import {
  ChartCard,
  IncomeExpenseBarChart,
  SpendingByCategoryChart,
  SpendingTrendChart,
  SummaryStatCard,
} from '../reports/ReportCharts'
import { getReport } from '../reports/reports.api'

interface BudgetProgressProps {
  budgets: Budget[]
  currency: string
}

function BudgetProgress({ budgets, currency }: BudgetProgressProps) {
  if (budgets.length === 0) {
    return (
      <Typography color="text.secondary">
        No budgets yet. Set an overall or category budget to track your spending.
      </Typography>
    )
  }

  return (
    <Stack spacing={2}>
      {budgets.map((budget) => {
        const name = budget.category?.name ?? 'Overall budget'
        const percent = Math.round(budget.percent)
        const color = budget.percent >= 100 ? 'error' : budget.percent >= 80 ? 'warning' : 'primary'

        return (
          <Box key={budget.id}>
            <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between', mb: 0.75 }}>
              <Typography variant="body2">{name}</Typography>
              <Typography variant="body2" color="text.secondary">
                {formatMoney(budget.spent, currency)} of {formatMoney(budget.amount, currency)} ·{' '}
                {percent}%
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={Math.min(100, Math.max(0, budget.percent))}
              color={color}
              aria-label={`${name}: ${percent}% used`}
            />
          </Box>
        )
      })}
    </Stack>
  )
}

export function DashboardPage() {
  const { user } = useAuth()
  const theme = useTheme()
  const location = useLocation()
  const currency = user?.currency ?? 'USD'
  const firstName = user?.name.split(' ')[0] ?? 'there'
  const { period } = useTimePeriod()
  const today = todayDateOnly()

  const reportQuery = useQuery({
    queryKey: ['reports', period.from ?? null, period.to ?? null],
    queryFn: async () => (await getReport(period.from, period.to)).data,
  })

  const budgetsQuery = useQuery({
    queryKey: ['budgets', today],
    queryFn: async () => (await getBudgets(today)).data,
  })

  const report = reportQuery.data
  const budgets = budgetsQuery.data?.budgets ?? []
  const linkWithPeriod = (pathname: string) => ({ pathname, search: location.search })

  return (
    <AppShell title="Dashboard">
      <Stack spacing={1} sx={{ mb: 3 }}>
        <Typography variant="overline" color="primary">
          Dashboard
        </Typography>
        <Typography variant="h1" component="h1">
          Welcome, {firstName}
        </Typography>
        <Typography color="text.secondary">
          {report?.period.start && report.period.end
            ? `Showing ${report.period.start} to ${report.period.end}.`
            : 'Choose a period in the top bar to review your money.'}
        </Typography>
      </Stack>

      {reportQuery.isPending ? (
        <Stack spacing={2}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
              gap: 2,
            }}
          >
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} variant="rounded" height={110} />
            ))}
          </Box>
          <Skeleton variant="rounded" height={320} />
          <Skeleton variant="rounded" height={260} />
        </Stack>
      ) : reportQuery.isError ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void reportQuery.refetch()}>
              Try again
            </Button>
          }
        >
          {reportQuery.error instanceof ApiError
            ? reportQuery.error.message
            : 'Could not load your dashboard.'}
        </Alert>
      ) : !report || report.totals.recordCount === 0 ? (
        <Paper sx={{ p: { xs: 4, sm: 6 }, textAlign: 'center' }}>
          <InsightsOutlinedIcon sx={{ fontSize: 40, color: 'text.secondary' }} />
          <Typography variant="h3" component="h2" sx={{ mt: 1 }}>
            No records in this period
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1 }}>
            Choose another period or add a record to see your charts.
          </Typography>
          <Button
            component={RouterLink}
            to={linkWithPeriod('/records')}
            variant="contained"
            startIcon={<AddOutlinedIcon />}
            sx={{ mt: 3 }}
          >
            Add record
          </Button>
        </Paper>
      ) : (
        <Stack spacing={3}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
              gap: 2,
            }}
          >
            <SummaryStatCard
              label="Income"
              minorUnits={report.totals.income}
              currency={currency}
              tone={theme.palette.income.main}
            />
            <SummaryStatCard
              label="Expenses"
              minorUnits={report.totals.expenses}
              currency={currency}
              tone={theme.palette.expense.main}
            />
            <SummaryStatCard label="Net" minorUnits={report.totals.net} currency={currency} />
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, minmax(0, 1fr))' },
              gap: 2,
            }}
          >
            <ChartCard title="Spending by category">
              <SpendingByCategoryChart categories={report.byCategory} currency={currency} />
            </ChartCard>

            <ChartCard title="Income vs expenses">
              <IncomeExpenseBarChart
                totals={report.totals}
                previousTotals={report.previousTotals}
                currency={currency}
              />
            </ChartCard>
          </Box>

          <ChartCard title="Spending trend">
            <SpendingTrendChart
              daily={report.daily}
              from={period.from}
              to={period.to}
              currency={currency}
            />
          </ChartCard>

          <Paper sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 2 }}
            >
              <Box>
                <Typography variant="h3" component="h2">
                  Budget progress
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Budgets follow their own weekly, monthly, or yearly period.
                </Typography>
              </Box>
              <Button component={RouterLink} to={linkWithPeriod('/budgets')} variant="outlined">
                Manage budgets
              </Button>
            </Stack>

            {budgetsQuery.isPending ? (
              <Skeleton variant="rounded" height={90} />
            ) : budgetsQuery.isError ? (
              <Typography color="text.secondary">Could not load your budgets.</Typography>
            ) : (
              <BudgetProgress budgets={budgets} currency={currency} />
            )}
          </Paper>
        </Stack>
      )}

      <Paper sx={{ p: { xs: 2, sm: 3 }, mt: 3 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
        >
          <Box>
            <Typography variant="h3" component="h2">
              Review and report
            </Typography>
            <Typography color="text.secondary">
              Compare this period with the one before it, open the spending calendar, or download a
              PDF.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
            <Button component={RouterLink} to={linkWithPeriod('/reports')} variant="contained">
              View reports
            </Button>
            <Button component={RouterLink} to={linkWithPeriod('/goals')} variant="outlined">
              Goals
            </Button>
            <Button component={RouterLink} to={linkWithPeriod('/recurring')} variant="outlined">
              Recurring
            </Button>
          </Stack>
        </Stack>
      </Paper>

      <Paper sx={{ p: { xs: 3, sm: 4 }, mt: 3 }}>
        <Stack spacing={2}>
          <Typography variant="h3" component="h2">
            Account
          </Typography>
          <Typography color="text.secondary">
            You are signed in as {user?.email}. Permanently remove your account and all of your
            data. This cannot be undone.
          </Typography>
          <Box>
            <Button component={RouterLink} to="/delete-account" color="error" variant="outlined">
              Delete account
            </Button>
          </Box>
        </Stack>
      </Paper>
    </AppShell>
  )
}
