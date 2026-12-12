import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined'
import { Alert, Box, Button, CircularProgress, Link, Paper, Stack, Typography } from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { ApiError } from '../../shared/api'
import { useAuth } from '../auth/use-auth'
import { generateInsights } from './insights.api'

interface InsightsCardProps {
  /** The chosen period's dates, or null when the period is All time. */
  from: string | null
  to: string | null
}

function insightError(error: unknown) {
  if (!(error instanceof ApiError)) {
    return { severity: 'error' as const, message: 'Something went wrong. Try again.' }
  }

  if (error.code === 'AI_BUSY') {
    return {
      severity: 'info' as const,
      message: 'AI is busy, try again later.',
    }
  }

  if (error.code === 'AI_DISABLED' || error.code === 'AI_LIMIT_REACHED') {
    return { severity: 'warning' as const, message: error.message }
  }

  return { severity: 'error' as const, message: error.message }
}

/**
 * The AI insights card, shared by the dashboard and the reports page. It
 * summarizes the records of the chosen period and saves nothing — the summary
 * is shown as text only. Call sites pass a period `key` so a period change
 * starts from a fresh card.
 */
export function InsightsCard({ from, to }: InsightsCardProps) {
  const { user } = useAuth()
  const [summary, setSummary] = useState<string | null>(null)

  const aiAvailable = Boolean(user?.aiEnabled && user?.chatInsightsEnabled)

  const mutation = useMutation({
    mutationFn: () => generateInsights({ ...(from && to ? { from, to } : {}) }),
    onSuccess: (response) => {
      setSummary(response.data.insight.summary)
    },
  })

  const error = mutation.isError ? insightError(mutation.error) : null

  return (
    <Paper sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack spacing={2}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
        >
          <Box>
            <Typography variant="h3" component="h2">
              AI insights
            </Typography>
            <Typography variant="body2" color="text.secondary">
              A summary of your records for the chosen period, written by AI.
            </Typography>
          </Box>
          <Button
            variant="contained"
            startIcon={<InsightsOutlinedIcon />}
            onClick={() => mutation.mutate()}
            disabled={!aiAvailable || mutation.isPending}
          >
            {mutation.isPending ? 'Generating…' : summary ? 'Generate again' : 'Generate insights'}
          </Button>
        </Stack>

        {!aiAvailable ? (
          <Alert severity="warning">
            Insights are turned off. Turn on AI features and chat in{' '}
            <Link component={RouterLink} to="/settings">
              Settings
            </Link>
            .
          </Alert>
        ) : null}

        {mutation.isPending ? (
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }} role="status">
            <CircularProgress size={18} />
            <Typography color="text.secondary">Reading your records…</Typography>
          </Stack>
        ) : null}

        {summary ? (
          <Typography sx={{ whiteSpace: 'pre-wrap' }} aria-live="polite">
            {summary}
          </Typography>
        ) : null}

        {error ? (
          <Alert severity={error.severity}>
            {error.message}
            {error.severity === 'warning' ? (
              <>
                {' '}
                <Link component={RouterLink} to="/settings">
                  Open Settings
                </Link>
              </>
            ) : null}
          </Alert>
        ) : null}

        {summary ? (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            Insights use only the amounts, dates, and categories from this period.
          </Typography>
        ) : null}
      </Stack>
    </Paper>
  )
}
