import { Box, Paper, Stack, Typography, useTheme } from '@mui/material'
import { useId, type ReactNode } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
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

function useChartTooltipStyles() {
  const theme = useTheme()
  return {
    contentStyle: {
      backgroundColor: theme.palette.background.paper,
      border: `1px solid ${theme.palette.divider}`,
      borderRadius: 12,
      boxShadow: theme.shadows[3],
      padding: '8px 12px',
      fontSize: '0.8125rem',
      color: theme.palette.text.primary,
    },
    labelStyle: {
      color: theme.palette.text.secondary,
      fontWeight: 600,
      marginBottom: 4,
    },
    itemStyle: {
      padding: '2px 0',
      fontFamily: theme.typography.fontFamilyMono,
    },
  }
}

interface SummaryStatCardProps {
  label: string
  minorUnits: number
  currency: string
  tone?: string
}

export function SummaryStatCard({ label, minorUnits, currency, tone }: SummaryStatCardProps) {
  return (
    <Paper
      sx={{
        p: 2.5,
        borderRadius: 3.5,
        border: 1,
        borderColor: 'divider',
        boxShadow: (theme) =>
          theme.palette.mode === 'light'
            ? '0 1px 3px rgba(24, 26, 31, 0.04)'
            : '0 1px 3px rgba(0, 0, 0, 0.25)',
      }}
    >
      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>
        {label}
      </Typography>
      <Money
        minorUnits={minorUnits}
        currency={currency}
        showSign={false}
        variant="h3"
        sx={{
          mt: 0.75,
          fontSize: { xs: '1.375rem', sm: '1.5rem' },
          fontWeight: 700,
          color: tone,
        }}
      />
    </Paper>
  )
}

export function ChartCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Paper
      sx={{
        p: { xs: 2, sm: 3 },
        borderRadius: 3.5,
        border: 1,
        borderColor: 'divider',
        boxShadow: (theme) =>
          theme.palette.mode === 'light'
            ? '0 1px 3px rgba(24, 26, 31, 0.04)'
            : '0 1px 3px rgba(0, 0, 0, 0.25)',
      }}
    >
      <Typography variant="h3" component="h2" sx={{ mb: 2, fontWeight: 600 }}>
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
  height = 280,
}: SpendingByCategoryChartProps) {
  const theme = useTheme()
  const palette = theme.palette.chart
  const tooltipStyles = useChartTooltipStyles()

  if (categories.length === 0) {
    return <Typography color="text.secondary">No expenses in this period.</Typography>
  }

  const totalSpent = categories.reduce((sum, category) => sum + category.amount, 0)

  return (
    <Box
      role="img"
      aria-label="Spending by category chart"
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: 'minmax(200px, 1fr) minmax(160px, 1fr)' },
        alignItems: 'center',
        gap: 2,
      }}
    >
      <Box sx={{ position: 'relative', height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={categories}
              dataKey="amount"
              nameKey="name"
              innerRadius="62%"
              outerRadius="88%"
              paddingAngle={3}
              cornerRadius={4}
              stroke={theme.palette.background.paper}
              strokeWidth={2}
            >
              {categories.map((category, index) => (
                <Cell
                  key={category.categoryId}
                  fill={categoryColor(category.name, index, palette)}
                />
              ))}
            </Pie>
            <ChartTooltip
              formatter={(value) => formatMoney(Number(value), currency)}
              contentStyle={tooltipStyles.contentStyle}
              itemStyle={tooltipStyles.itemStyle}
            />
          </PieChart>
        </ResponsiveContainer>
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            px: 2,
          }}
        >
          <Money
            minorUnits={totalSpent}
            currency={currency}
            showSign={false}
            variant="h4"
            sx={{ fontWeight: 700 }}
          />
          <Typography variant="caption" color="text.secondary">
            Total Spent
          </Typography>
        </Box>
      </Box>

      <Stack spacing={1.25} sx={{ minWidth: 0 }}>
        {categories.map((category, index) => {
          const share = totalSpent > 0 ? Math.round((category.amount / totalSpent) * 100) : 0
          return (
            <Stack
              key={category.categoryId}
              direction="row"
              spacing={1.25}
              sx={{ alignItems: 'center', minWidth: 0 }}
            >
              <Box
                aria-hidden
                sx={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  backgroundColor: categoryColor(category.name, index, palette),
                  flexShrink: 0,
                }}
              />
              <Typography variant="body2" noWrap sx={{ flex: 1, fontWeight: 500 }}>
                {category.name}
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{
                  fontFamily: theme.typography.fontFamilyMono,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {share}%
              </Typography>
            </Stack>
          )
        })}
      </Stack>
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
  const tooltipStyles = useChartTooltipStyles()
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
          <CartesianGrid stroke={theme.palette.divider} strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fill: theme.palette.text.secondary, fontSize: 12 }}
          />
          <YAxis
            width={90}
            axisLine={false}
            tickLine={false}
            tick={{ fill: theme.palette.text.secondary, fontSize: 12 }}
            tickFormatter={(value) => formatMoney(Number(value), currency)}
          />
          <ChartTooltip
            formatter={(value) => formatMoney(Number(value), currency)}
            contentStyle={tooltipStyles.contentStyle}
            labelStyle={tooltipStyles.labelStyle}
            itemStyle={tooltipStyles.itemStyle}
          />
          <Legend verticalAlign="top" align="right" iconType="circle" iconSize={8} />
          <Bar
            dataKey="income"
            name="Income"
            fill={theme.palette.income.main}
            radius={[6, 6, 0, 0]}
            maxBarSize={48}
          />
          <Bar
            dataKey="expenses"
            name="Expenses"
            fill={theme.palette.expense.main}
            radius={[6, 6, 0, 0]}
            maxBarSize={48}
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
  const tooltipStyles = useChartTooltipStyles()
  const chartId = useId()
  const incomeGradientId = `income-fill-${chartId}`
  const expenseGradientId = `expense-fill-${chartId}`
  const trend = buildTrend(daily, from, to)
  const showDots = trend.length <= 24

  return (
    <Box role="img" aria-label="Spending trend chart" sx={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={trend}>
          <defs>
            <linearGradient id={incomeGradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={theme.palette.income.main} stopOpacity={0.22} />
              <stop offset="100%" stopColor={theme.palette.income.main} stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id={expenseGradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={theme.palette.expense.main} stopOpacity={0.22} />
              <stop offset="100%" stopColor={theme.palette.expense.main} stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={theme.palette.divider} strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            minTickGap={24}
            axisLine={false}
            tickLine={false}
            tick={{ fill: theme.palette.text.secondary, fontSize: 12 }}
          />
          <YAxis
            width={90}
            axisLine={false}
            tickLine={false}
            tick={{ fill: theme.palette.text.secondary, fontSize: 12 }}
            tickFormatter={(value) => formatMoney(Number(value), currency)}
          />
          <ChartTooltip
            formatter={(value) => formatMoney(Number(value), currency)}
            contentStyle={tooltipStyles.contentStyle}
            labelStyle={tooltipStyles.labelStyle}
            itemStyle={tooltipStyles.itemStyle}
          />
          <Legend verticalAlign="top" align="right" iconType="circle" iconSize={8} />
          <Area
            type="monotone"
            dataKey="income"
            name="Income"
            stroke={theme.palette.income.main}
            strokeWidth={2.5}
            fill={`url(#${incomeGradientId})`}
            dot={
              showDots
                ? {
                    r: 3.5,
                    strokeWidth: 2,
                    stroke: theme.palette.background.paper,
                    fill: theme.palette.income.main,
                  }
                : false
            }
            activeDot={{
              r: 5,
              strokeWidth: 2,
              stroke: theme.palette.background.paper,
              fill: theme.palette.income.main,
            }}
          />
          <Area
            type="monotone"
            dataKey="expenses"
            name="Expenses"
            stroke={theme.palette.expense.main}
            strokeWidth={2.5}
            fill={`url(#${expenseGradientId})`}
            dot={
              showDots
                ? {
                    r: 3.5,
                    strokeWidth: 2,
                    stroke: theme.palette.background.paper,
                    fill: theme.palette.expense.main,
                  }
                : false
            }
            activeDot={{
              r: 5,
              strokeWidth: 2,
              stroke: theme.palette.background.paper,
              fill: theme.palette.expense.main,
            }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </Box>
  )
}
