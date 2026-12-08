import ChatBubbleOutlineOutlinedIcon from '@mui/icons-material/ChatBubbleOutlineOutlined'
import SendOutlinedIcon from '@mui/icons-material/SendOutlined'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  Link,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import type { ChatMessage } from '../../api/generated'
import { ApiError } from '../../shared/api'
import { AppShell } from '../../shared/AppShell'
import { PERIOD_LABELS } from '../../shared/time-period'
import { useTimePeriod } from '../../shared/use-time-period'
import { useAuth } from '../auth/use-auth'
import { askChat } from './chat.api'

interface ChatEntry extends ChatMessage {
  id: number
}

const suggestions = [
  'How much did I spend on food this period?',
  'What were my biggest expenses?',
  'Did my income beat my expenses?',
  'Show my coffee spending.',
]

function assistantError(error: unknown) {
  if (!(error instanceof ApiError)) {
    return { severity: 'error' as const, message: 'Something went wrong. Try again.' }
  }

  if (error.code === 'AI_BUSY') {
    return {
      severity: 'info' as const,
      message: 'AI is busy, try again later.',
    }
  }

  if (error.code === 'AI_DISABLED') {
    return { severity: 'warning' as const, message: error.message }
  }

  if (error.code === 'AI_LIMIT_REACHED') {
    return { severity: 'warning' as const, message: error.message }
  }

  return { severity: 'error' as const, message: error.message }
}

export function ChatPage() {
  const { user } = useAuth()
  const { preset, period } = useTimePeriod()
  const [entries, setEntries] = useState<ChatEntry[]>([])
  const [question, setQuestion] = useState('')
  const nextId = useRef(1)
  const listRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const mutation = useMutation({
    mutationFn: askChat,
    onSuccess: (response) => {
      setEntries((current) => [
        ...current,
        { id: nextId.current++, role: 'ASSISTANT', content: response.data.answer },
      ])
    },
  })

  const aiAvailable = Boolean(user?.aiEnabled && user?.chatInsightsEnabled)
  const periodLabel =
    preset === 'CUSTOM' ? `${period.from ?? ''} to ${period.to ?? ''}` : PERIOD_LABELS[preset]

  useEffect(() => {
    const list = listRef.current

    if (list) {
      list.scrollTop = list.scrollHeight
    }
  }, [entries, mutation.isPending])

  const send = (text: string) => {
    const value = text.trim()

    if (!value || mutation.isPending || !aiAvailable) {
      return
    }

    const history = entries.slice(-10).map(({ role, content }) => ({ role, content }))

    setEntries((current) => [...current, { id: nextId.current++, role: 'USER', content: value }])
    setQuestion('')
    mutation.mutate({
      question: value,
      history,
      ...(period.from && period.to ? { from: period.from, to: period.to } : {}),
    })
    inputRef.current?.focus()
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    send(question)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      send(question)
    }
  }

  const error = mutation.isError ? assistantError(mutation.error) : null

  return (
    <AppShell title="Chat">
      <Stack spacing={2}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
        >
          <Typography color="text.secondary">
            Answers use only your own records, for the time period you choose.
          </Typography>
          {entries.length > 0 ? (
            <Button
              variant="text"
              onClick={() => {
                mutation.reset()
                setEntries([])
                inputRef.current?.focus()
              }}
              disabled={mutation.isPending}
            >
              New conversation
            </Button>
          ) : null}
        </Stack>

        {!aiAvailable ? (
          <Alert severity="warning">
            Chat is turned off. Turn on AI features and chat in{' '}
            <Link component={RouterLink} to="/settings">
              Settings
            </Link>
            .
          </Alert>
        ) : null}

        <Paper sx={{ p: { xs: 2, sm: 2.5 } }}>
          <Stack
            ref={listRef}
            spacing={2}
            aria-live="polite"
            sx={{
              height: { xs: '48vh', md: '52vh' },
              overflowY: 'auto',
              pr: 1,
            }}
          >
            {entries.length === 0 && !mutation.isPending ? (
              <Stack spacing={2} sx={{ alignItems: 'center', py: 4, textAlign: 'center' }}>
                <ChatBubbleOutlineOutlinedIcon sx={{ fontSize: 44, color: 'text.secondary' }} />
                <Typography variant="h3" component="h2">
                  Ask about your money
                </Typography>
                <Typography color="text.secondary" sx={{ maxWidth: 520 }}>
                  I can look up spending by category, income and expenses, your largest purchases,
                  and search your records. No SQL and no other user’s data.
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Current period: {periodLabel}
                </Typography>
                <Stack
                  direction="row"
                  spacing={1}
                  useFlexGap
                  sx={{ flexWrap: 'wrap', justifyContent: 'center' }}
                >
                  {suggestions.map((suggestion) => (
                    <Button
                      key={suggestion}
                      size="small"
                      variant="outlined"
                      onClick={() => send(suggestion)}
                      disabled={!aiAvailable}
                    >
                      {suggestion}
                    </Button>
                  ))}
                </Stack>
              </Stack>
            ) : null}

            {entries.map((entry) => (
              <Box
                key={entry.id}
                sx={{
                  alignSelf: entry.role === 'USER' ? 'flex-end' : 'flex-start',
                  maxWidth: { xs: '92%', sm: '78%' },
                  px: 2,
                  py: 1.5,
                  borderRadius: 2,
                  backgroundColor: entry.role === 'USER' ? 'primary.main' : 'background.default',
                  color: entry.role === 'USER' ? 'primary.contrastText' : 'text.primary',
                  border: entry.role === 'USER' ? 0 : 1,
                  borderColor: 'divider',
                  whiteSpace: 'pre-wrap',
                }}
              >
                <Typography
                  variant="body2"
                  sx={{ display: 'block', mb: 0.25, opacity: 0.8, fontWeight: 500 }}
                >
                  {entry.role === 'USER' ? 'You' : 'CoinTrail'}
                </Typography>
                <Typography>{entry.content}</Typography>
              </Box>
            ))}

            {mutation.isPending ? (
              <Stack
                direction="row"
                spacing={1.5}
                sx={{
                  alignSelf: 'flex-start',
                  alignItems: 'center',
                  px: 2,
                  py: 1.5,
                  border: 1,
                  borderColor: 'divider',
                  borderRadius: 2,
                }}
                role="status"
              >
                <CircularProgress size={18} />
                <Typography color="text.secondary">Checking your records…</Typography>
              </Stack>
            ) : null}
          </Stack>
        </Paper>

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

        <Paper component="form" onSubmit={submit} sx={{ p: 2 }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-end' }}>
            <TextField
              inputRef={inputRef}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about your spending, income, or a record…"
              slotProps={{ htmlInput: { 'aria-label': 'Your question' } }}
              multiline
              maxRows={4}
              fullWidth
              disabled={!aiAvailable}
            />
            <IconButton
              type="submit"
              color="primary"
              aria-label="Send message"
              disabled={!aiAvailable || mutation.isPending || !question.trim()}
              sx={{ mb: 0.25 }}
            >
              <SendOutlinedIcon />
            </IconButton>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Enter to send · Shift+Enter for a new line
          </Typography>
        </Paper>
      </Stack>
    </AppShell>
  )
}
