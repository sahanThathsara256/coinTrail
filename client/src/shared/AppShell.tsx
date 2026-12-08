import ChatBubbleOutlineOutlinedIcon from '@mui/icons-material/ChatBubbleOutlineOutlined'
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined'
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined'
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined'
import MoreHorizOutlinedIcon from '@mui/icons-material/MoreHorizOutlined'
import PieChartOutlinedIcon from '@mui/icons-material/PieChartOutlined'
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined'
import RepeatOutlinedIcon from '@mui/icons-material/RepeatOutlined'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import {
  AppBar,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Button,
  Container,
  Divider,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material'
import { useState, type ReactNode } from 'react'
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/use-auth'
import { AlertsBell } from '../features/alerts/AlertsBell'
import { DueRecurringDialog } from '../features/recurring/DueRecurringDialog'
import { Logo } from './Logo'
import { TimePeriodSelector } from './TimePeriodSelector'

interface AppShellProps {
  title: string
  children: ReactNode
}

const navigation = [
  { label: 'Dashboard', to: '/dashboard', icon: <DashboardOutlinedIcon /> },
  { label: 'Records', to: '/records', icon: <ReceiptLongOutlinedIcon /> },
  { label: 'Budgets', to: '/budgets', icon: <PieChartOutlinedIcon /> },
  { label: 'Goals', to: '/goals', icon: <FlagOutlinedIcon /> },
  { label: 'Recurring', to: '/recurring', icon: <RepeatOutlinedIcon /> },
  { label: 'Reports', to: '/reports', icon: <InsightsOutlinedIcon /> },
  { label: 'Chat', to: '/chat', icon: <ChatBubbleOutlineOutlinedIcon /> },
]

const periodPages = ['/dashboard', '/records', '/reports', '/chat']

const settingsItem = {
  label: 'Settings',
  to: '/settings',
  icon: <SettingsOutlinedIcon />,
}

const mobilePrimary = navigation.slice(0, 4)
const mobileMore = [...navigation.slice(4), settingsItem]

export function AppShell({ title, children }: AppShellProps) {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [moreAnchor, setMoreAnchor] = useState<HTMLElement | null>(null)

  const handleSignOut = () => {
    // Leave the guarded route first so the route guard cannot redirect to sign-in.
    navigate('/', { replace: true })
    void signOut()
  }

  const navigationTarget = (to: string) => ({ pathname: to, search: location.search })
  const showPeriodSelector = periodPages.includes(location.pathname)

  return (
    <Box sx={{ minHeight: '100vh', backgroundColor: 'background.default' }}>
      <Box
        component="nav"
        aria-label="Main navigation"
        sx={{
          display: { xs: 'none', md: 'block' },
          position: 'fixed',
          top: 0,
          bottom: 0,
          left: 0,
          width: 240,
          borderRight: 1,
          borderColor: 'divider',
          backgroundColor: 'background.paper',
        }}
      >
        <Box sx={{ p: 2.5 }}>
          <Logo />
        </Box>
        <Divider />
        <List sx={{ px: 1.5, py: 2 }}>
          {navigation.map((item) => (
            <ListItemButton
              key={item.to}
              component={RouterLink}
              to={navigationTarget(item.to)}
              selected={location.pathname === item.to}
              sx={{ borderRadius: 1.5, mb: 0.5 }}
            >
              <ListItemIcon sx={{ minWidth: 40 }}>{item.icon}</ListItemIcon>
              <ListItemText primary={item.label} />
            </ListItemButton>
          ))}
        </List>
        <Divider />
        <List sx={{ px: 1.5, py: 2 }}>
          <ListItemButton
            component={RouterLink}
            to={navigationTarget(settingsItem.to)}
            selected={location.pathname === settingsItem.to}
            sx={{ borderRadius: 1.5 }}
          >
            <ListItemIcon sx={{ minWidth: 40 }}>{settingsItem.icon}</ListItemIcon>
            <ListItemText primary={settingsItem.label} />
          </ListItemButton>
        </List>
      </Box>

      <Box sx={{ ml: { md: '240px' }, pb: { xs: 8, md: 0 } }}>
        <AppBar position="sticky" component="header">
          <Toolbar
            sx={{
              minHeight: { xs: 64, md: 72 },
              justifyContent: 'space-between',
              gap: 2,
              px: { xs: 2, md: 3 },
            }}
          >
            <Typography variant="h5" component="h1">
              {title}
            </Typography>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              {showPeriodSelector ? (
                <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
                  <TimePeriodSelector />
                </Box>
              ) : null}
              <AlertsBell />
              <Tooltip title="Settings">
                <IconButton
                  component={RouterLink}
                  to="/settings"
                  aria-label="Settings"
                  color="inherit"
                >
                  <SettingsOutlinedIcon />
                </IconButton>
              </Tooltip>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ display: { xs: 'none', sm: 'block' } }}
              >
                {user?.name}
              </Typography>
              <Button color="inherit" onClick={handleSignOut}>
                Sign out
              </Button>
            </Stack>
          </Toolbar>
        </AppBar>

        {showPeriodSelector ? (
          <Box
            sx={{
              display: { xs: 'block', sm: 'none' },
              px: 2,
              py: 1.5,
              borderBottom: 1,
              borderColor: 'divider',
              backgroundColor: 'background.paper',
            }}
          >
            <TimePeriodSelector compact />
          </Box>
        ) : null}

        <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
          {children}
        </Container>
      </Box>

      <BottomNavigation
        showLabels
        value={
          mobilePrimary.some((item) => item.to === location.pathname) ? location.pathname : 'more'
        }
        sx={{
          display: { md: 'none' },
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          borderTop: 1,
          borderColor: 'divider',
          backgroundColor: 'background.paper',
        }}
      >
        {mobilePrimary.map((item) => (
          <BottomNavigationAction
            key={item.to}
            label={item.label}
            icon={item.icon}
            value={item.to}
            component={RouterLink}
            to={navigationTarget(item.to)}
          />
        ))}
        <BottomNavigationAction
          label="More"
          icon={<MoreHorizOutlinedIcon />}
          value="more"
          onClick={(event) => setMoreAnchor(event.currentTarget)}
          aria-haspopup="menu"
          aria-expanded={Boolean(moreAnchor)}
        />
      </BottomNavigation>

      <Menu
        anchorEl={moreAnchor}
        open={Boolean(moreAnchor)}
        onClose={() => setMoreAnchor(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        {mobileMore.map((item) => (
          <MenuItem
            key={item.to}
            component={RouterLink}
            to={navigationTarget(item.to)}
            selected={location.pathname === item.to}
            onClick={() => setMoreAnchor(null)}
          >
            <ListItemIcon sx={{ minWidth: 36 }}>{item.icon}</ListItemIcon>
            <ListItemText primary={item.label} />
          </MenuItem>
        ))}
      </Menu>

      <DueRecurringDialog />
    </Box>
  )
}
