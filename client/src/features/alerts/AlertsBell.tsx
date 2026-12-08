import NotificationsNoneOutlinedIcon from '@mui/icons-material/NotificationsNoneOutlined'
import {
  Badge,
  Box,
  Button,
  Divider,
  IconButton,
  ListItemText,
  Menu,
  MenuItem,
  Tooltip,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { BudgetAlert } from '../../api/generated'
import { getAlerts, markAlertRead, markAllAlertsRead } from './alerts.api'

function alertTitle(alert: BudgetAlert): string {
  const target =
    alert.budget.scope === 'OVERALL'
      ? 'Overall budget'
      : `${alert.budget.category?.name ?? 'Category'} budget`

  return `${target} reached ${alert.level === 'EIGHTY' ? '80%' : '100%'}`
}

export function AlertsBell() {
  const queryClient = useQueryClient()
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)

  const alertsQuery = useQuery({
    queryKey: ['alerts'],
    queryFn: async () => (await getAlerts()).data,
    refetchInterval: 60_000,
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['alerts'] })
  }

  const markRead = useMutation({
    mutationFn: markAlertRead,
    onSuccess: invalidate,
  })

  const markAll = useMutation({
    mutationFn: markAllAlertsRead,
    onSuccess: invalidate,
  })

  const alerts = alertsQuery.data?.alerts ?? []
  const unreadCount = alertsQuery.data?.unreadCount ?? 0
  const open = Boolean(anchorEl)

  const handleAlertClick = (alert: BudgetAlert) => {
    if (!alert.isRead) {
      markRead.mutate(alert.id)
    }

    setAnchorEl(null)
  }

  return (
    <>
      <Tooltip title="Alerts">
        <IconButton
          color="inherit"
          aria-label={`Alerts${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
          onClick={(event) => setAnchorEl(event.currentTarget)}
        >
          <Badge badgeContent={unreadCount} color="error">
            <NotificationsNoneOutlinedIcon />
          </Badge>
        </IconButton>
      </Tooltip>

      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={() => setAnchorEl(null)}
        slotProps={{ paper: { sx: { width: 340, maxWidth: 'calc(100vw - 32px)' } } }}
      >
        <Box
          sx={{
            px: 2,
            py: 1,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 2,
          }}
        >
          <Typography variant="subtitle2">Alerts</Typography>
          {unreadCount > 0 ? (
            <Button size="small" onClick={() => markAll.mutate()} disabled={markAll.isPending}>
              Mark all read
            </Button>
          ) : null}
        </Box>
        <Divider />
        {alerts.length === 0 ? (
          <MenuItem disabled>No alerts yet</MenuItem>
        ) : (
          alerts.map((alert) => (
            <MenuItem
              key={alert.id}
              onClick={() => handleAlertClick(alert)}
              sx={{ alignItems: 'flex-start', whiteSpace: 'normal' }}
            >
              <ListItemText
                primary={alertTitle(alert)}
                secondary={`${alert.periodStart}${alert.isRead ? '' : ' · Unread'}`}
                slotProps={{
                  primary: { sx: { fontWeight: alert.isRead ? 400 : 600 } },
                }}
              />
            </MenuItem>
          ))
        )}
      </Menu>
    </>
  )
}
