import ChevronLeftOutlinedIcon from '@mui/icons-material/ChevronLeftOutlined'
import ChevronRightOutlinedIcon from '@mui/icons-material/ChevronRightOutlined'
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined'
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined'
import {
  Alert,
  Box,
  Button,
  IconButton,
  Paper,
  Skeleton,
  Stack,
  Typography,
  useTheme,
} from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import type { ReportComparisonMetric, ReportDailyEntry } from '../../api/generated'
import { ApiError } from '../../shared/api'
import { AppShell } from '../../shared/AppShell'
import { formatMoney } from '../../shared/format-money'
import { Money } from '../../shared/Money'
import { todayDateOnly } from '../../shared/time-period'
import { useTimePeriod } from '../../shared/use-time-period'
import { useAuth } from '../auth/use-auth'
import { InsightsCard } from '../insights/InsightsCard'
import {
  ChartCard,
  IncomeExpenseBarChart,
  SpendingByCategoryChart,
  SpendingTrendChart,
  SummaryStatCard,
} from './ReportCharts'
import { formatMonth, formatShortDate } from './report-data'
import { downloadReport, getReport } from './reports.api'

interface ComparisonCardProps {
  label: string
  metric: ReportComparisonMetric
  currency: string
  kind: 'income' | 'expenses' | 'net'
}

function ComparisonCard({ label, metric, currency, kind }: ComparisonCardProps) {
  const theme = useTheme()
  const improved = kind === 'expenses' ? metric.change <= 0 : metric.change >= 0
  const changeColor = improved ? theme.palette.income.main : theme.palette.expense.main
  const percent =
    metric.percentChange === null
      ? 'new'
      : `${metric.percentChange > 0 ? '+' : ''}${metric.percentChange}%`

  return (
    <Paper sx={{ p: 2.5 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Money minorUnits={metric.current} currency={currency} showSign={false} variant="h4" />
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
        Previous: {formatMoney(metric.previous, currency)}
      </Typography>
      <Typography variant="body2" sx={{ mt: 0.5, color: changeColor }}>
        {metric.change >= 0 ? '+' : '−'}
        {formatMoney(Math.abs(metric.change), currency)} ({percent})
      </Typography>
    </Paper>
  )
}

interface SpendingCalendarProps {
  daily: ReportDailyEntry[]
  from?: string
  to?: string
  currency: string
}

function SpendingCalendar({ daily, from, to, currency }: SpendingCalendarProps) {
  const theme = useTheme()
  const today = todayDateOnly()
  const [month, setMonth] = useState((to ?? today).slice(0, 7))
  const [yearText, monthText] = month.split('-')
  const year = Number(yearText)
  const monthNumber = Number(monthText)
  const entries = new Map(daily.map((entry) => [entry.date, entry]))
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  const leadingBlanks = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7
  const cells: Array<string | null> = [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...Array.from(
      { length: daysInMonth },
      (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`,
    ),
  ]
  const monthTotal = cells.reduce(
    (total, date) => total + (date ? (entries.get(date)?.expenses ?? 0) : 0),
    0,
  )

  const moveMonth = (delta: number) => {
    const next = new Date(Date.UTC(year, monthNumber - 1 + delta, 1))
    setMonth(`${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}`)
  }

  const isWithinPeriod = (date: string) => (!from || date >= from) && (!to || date <= to)

  return (
    <Paper sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
      >
        <Box>
          <Typography variant="h3" component="h2">
            Calendar
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Spending this month: {formatMoney(monthTotal, currency)}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <IconButton aria-label="Previous month" onClick={() => moveMonth(-1)}>
            <ChevronLeftOutlinedIcon />
          </IconButton>
          <Typography sx={{ minWidth: 150, textAlign: 'center' }}>{formatMonth(month)}</Typography>
          <IconButton aria-label="Next month" onClick={() => moveMonth(1)}>
            <ChevronRightOutlinedIcon />
          </IconButton>
        </Stack>
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
          gap: 0.75,
          mt: 2,
        }}
      >
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
          <Typography
            key={day}
            variant="caption"
            color="text.secondary"
            sx={{ textAlign: 'center', fontWeight: 600 }}
          >
            {day}
          </Typography>
        ))}

        {cells.map((date, index) => {
          if (!date) {
            return <Box key={`blank-${index}`} />
          }

          const expenses = entries.get(date)?.expenses ?? 0
          const within = isWithinPeriod(date)

          return (
            <Box
              key={date}
              aria-label={
                expenses > 0
                  ? `${formatShortDate(date)}: ${formatMoney(expenses, currency)} spent`
                  : `${formatShortDate(date)}: no spending`
              }
              sx={{
                minHeight: { xs: 52, sm: 64 },
                p: 0.75,
                border: 1,
                borderColor: date === today ? 'primary.main' : 'divider',
                borderRadius: 1.5,
                backgroundColor: within ? 'background.default' : 'transparent',
                opacity: within ? 1 : 0.4,
              }}
            >
              <Typography variant="caption" color="text.secondary">
                {Number(date.slice(8))}
              </Typography>
              {expenses > 0 ? (
                <Typography
                  variant="caption"
                  sx={{
                    display: 'block',
                    mt: 0.25,
                    fontFamily: theme.typography.fontFamilyMono,
                    color: 'expense.main',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {formatMoney(expenses, currency)}
                </Typography>
              ) : null}
            </Box>
          )
        })}
      </Box>
    </Paper>
  )
}

export function ReportsPage() {
  const { user } = useAuth()
  const theme = useTheme()
  const currency = user?.currency ?? 'USD'
  const { period } = useTimePeriod()
  const [downloading, setDownloading] = useState(false)
  const [pdfError, setPdfError] = useState<string | null>(null)

  const reportQuery = useQuery({
    queryKey: ['reports', period.from ?? null, period.to ?? null],
    queryFn: async () => (await getReport(period.from, period.to)).data,
  })

  const report = reportQuery.data

  const handleDownload = async () => {
    setDownloading(true)
    setPdfError(null)

    try {
      const blob = await downloadReport(period.from, period.to)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `cointrail-report-${period.to ?? todayDateOnly()}.pdf`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
    } catch (error) {
      setPdfError(
        error instanceof ApiError ? error.message : 'Could not download the report. Try again.',
      )
    } finally {
      setDownloading(false)
    }
  }

  return (
    <AppShell title="Reports">
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ mb: 3, justifyContent: 'space-between', alignItems: { sm: 'center' } }}
      >
        <Box>
          <Typography color="text.secondary">
            Review the chosen period, compare it with the previous one, and download a PDF.
          </Typography>
          {report?.period.start && report.period.end ? (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {report.period.start} to {report.period.end}
            </Typography>
          ) : null}
        </Box>
        <Button
          variant="contained"
          startIcon={<DownloadOutlinedIcon />}
          onClick={() => void handleDownload()}
          disabled={downloading || !report || report.totals.recordCount === 0}
        >
          {downloading ? 'Preparing…' : 'Download PDF'}
        </Button>
      </Stack>

      {pdfError ? (
        <Alert severity="error" sx={{ mb: 3 }}>
          {pdfError}
        </Alert>
      ) : null}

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
          <Skeleton variant="rounded" height={320} />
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
            : 'Could not load your report.'}
        </Alert>
      ) : !report || report.totals.recordCount === 0 ? (
        <Paper sx={{ p: { xs: 4, sm: 6 }, textAlign: 'center' }}>
          <InsightsOutlinedIcon sx={{ fontSize: 40, color: 'text.secondary' }} />
          <Typography variant="h3" component="h2" sx={{ mt: 1 }}>
            No records in this period
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1 }}>
            Choose another period or add a record to see a report.
          </Typography>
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

          {report.comparison && report.previousPeriod ? (
            <Box>
              <Typography variant="h3" component="h2" sx={{ mb: 0.5 }}>
                Compared with the previous period
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {report.previousPeriod.start} to {report.previousPeriod.end}
              </Typography>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
                  gap: 2,
                }}
              >
                <ComparisonCard
                  label="Income"
                  metric={report.comparison.income}
                  currency={currency}
                  kind="income"
                />
                <ComparisonCard
                  label="Expenses"
                  metric={report.comparison.expenses}
                  currency={currency}
                  kind="expenses"
                />
                <ComparisonCard
                  label="Net"
                  metric={report.comparison.net}
                  currency={currency}
                  kind="net"
                />
              </Box>
            </Box>
          ) : null}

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

          <InsightsCard
            key={`${period.from ?? 'all'}-${period.to ?? 'all'}`}
            from={period.from ?? null}
            to={period.to ?? null}
          />

          <SpendingCalendar
            key={`${period.from ?? 'all'}-${period.to ?? 'all'}`}
            daily={report.daily}
            from={period.from}
            to={period.to}
            currency={currency}
          />
        </Stack>
      )}

      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 3 }}>
        The report follows the period selector, including custom ranges.
      </Typography>
    </AppShell>
  )
}
