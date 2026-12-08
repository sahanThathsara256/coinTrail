import { Box, Paper, Typography, useTheme } from '@mui/material'
import type { ReactNode } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { ReportCategory, ReportDailyEntry, ReportTotals } from '../../api/generated'
import { formatMoney } from '../../shared/format-money'
import { Money } from '../../shared/Money'
import { buildTrend } from './report-data'

function categoryColor(name: string, index: number, palette: string[]): string {
  const fallback = palette[7] ?? palette[0] ?? '#6B7280'
  return name === 'Other' || index >= 7 ? fallback : (palette[index] ?? fallback)
}

interface SummaryStatCardProps {
  label: string
  minorUnits: number
  currency: string
  tone?: string
}

export function SummaryStatCard({ label, minorUnits, currency, tone }: SummaryStatCardProps) {
  return (
    <Paper sx={{ p: 2.5 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Money
        minorUnits={minorUnits}
        currency={currency}
        showSign={false}
        variant="h3"
        sx={{ mt: 0.5, color: tone }}
      />
    </Paper>
  )
}

export function ChartCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Paper sx={{ p: { xs: 2, sm: 3 } }}>
      <Typography variant="h3" component="h2" sx={{ mb: 2 }}>
        {title}
      </Typography>
      {children}
    </Paper>
  )
}

interface SpendingByCategoryChartProps {
  categories: ReportCategory[]
  currency: string
  height?: number
}

export function SpendingByCategoryChart({
  categories,
  currency,
  height = 300,
}: SpendingByCategoryChartProps) {
  const theme = useTheme()
  const palette = theme.palette.chart

  if (categories.length === 0) {
    return <Typography color="text.secondary">No expenses in this period.</Typography>
  }

  return (
    <Box role="img" aria-label="Spending by category chart" sx={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={categories}
            dataKey="amount"
            nameKey="name"
            innerRadius="55%"
            outerRadius="85%"
            paddingAngle={2}
          >
            {categories.map((category, index) => (
              <Cell key={category.categoryId} fill={categoryColor(category.name, index, palette)} />
            ))}
          </Pie>
          <ChartTooltip formatter={(value) => formatMoney(Number(value), currency)} />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </Box>
  )
}

interface IncomeExpenseBarChartProps {
  totals: ReportTotals
  previousTotals: ReportTotals | null
  currency: string
  height?: number
}

export function IncomeExpenseBarChart({
  totals,
  previousTotals,
  currency,
  height = 300,
}: IncomeExpenseBarChartProps) {
  const theme = useTheme()
  const data = [
    { label: 'Current', income: totals.income, expenses: totals.expenses },
    ...(previousTotals
      ? [
          {
            label: 'Previous',
            income: previousTotals.income,
            expenses: previousTotals.expenses,
          },
        ]
      : []),
  ]

  return (
    <Box role="img" aria-label="Income and expenses chart" sx={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" />
          <YAxis width={90} tickFormatter={(value) => formatMoney(Number(value), currency)} />
          <ChartTooltip formatter={(value) => formatMoney(Number(value), currency)} />
          <Legend />
          <Bar
            dataKey="income"
            name="Income"
            fill={theme.palette.income.main}
            radius={[4, 4, 0, 0]}
          />
          <Bar
            dataKey="expenses"
            name="Expenses"
            fill={theme.palette.expense.main}
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </Box>
  )
}

interface SpendingTrendChartProps {
  daily: ReportDailyEntry[]
  from?: string
  to?: string
  currency: string
  height?: number
}

export function SpendingTrendChart({
  daily,
  from,
  to,
  currency,
  height = 320,
}: SpendingTrendChartProps) {
  const theme = useTheme()
  const trend = buildTrend(daily, from, to)

  return (
    <Box role="img" aria-label="Spending trend chart" sx={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={trend}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" minTickGap={24} />
          <YAxis width={90} tickFormatter={(value) => formatMoney(Number(value), currency)} />
          <ChartTooltip formatter={(value) => formatMoney(Number(value), currency)} />
          <Legend />
          <Line
            type="monotone"
            dataKey="expenses"
            name="Expenses"
            stroke={theme.palette.expense.main}
            strokeWidth={2}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="income"
            name="Income"
            stroke={theme.palette.income.main}
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </Box>
  )
}
