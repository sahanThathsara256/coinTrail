import ArrowDropDownOutlinedIcon from '@mui/icons-material/ArrowDropDownOutlined'
import ChatBubbleOutlineOutlinedIcon from '@mui/icons-material/ChatBubbleOutlineOutlined'
import ChevronLeftOutlinedIcon from '@mui/icons-material/ChevronLeftOutlined'
import ChevronRightOutlinedIcon from '@mui/icons-material/ChevronRightOutlined'
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined'
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined'
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined'
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined'
import MoreHorizOutlinedIcon from '@mui/icons-material/MoreHorizOutlined'
import PieChartOutlinedIcon from '@mui/icons-material/PieChartOutlined'
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined'
import RepeatOutlinedIcon from '@mui/icons-material/RepeatOutlined'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import {
  AppBar,
  Avatar,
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
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { useState, type ReactNode } from 'react'
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/use-auth'
import { AlertsBell } from '../features/alerts/AlertsBell'
import { DueRecurringDialog } from '../features/recurring/DueRecurringDialog'
import { Logo } from './Logo'
import { TimePeriodSelector } from './TimePeriodSelector'
import { useSidebarCollapsed } from './use-sidebar-collapsed'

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

const SIDEBAR_WIDTH = 260
const SIDEBAR_COLLAPSED_WIDTH = 72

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
  const theme = useTheme()
  const reduceMotion = useMediaQuery('@media (prefers-reduced-motion: reduce)')
  const { collapsed, toggleCollapsed } = useSidebarCollapsed()
  const [moreAnchor, setMoreAnchor] = useState<HTMLElement | null>(null)
  const [accountAnchor, setAccountAnchor] = useState<HTMLElement | null>(null)

  const handleSignOut = () => {
    // Leave the guarded route first so the route guard cannot redirect to sign-in.
    navigate('/', { replace: true })
    void signOut()
  }

  const navigationTarget = (to: string) => ({ pathname: to, search: location.search })
  const showPeriodSelector = periodPages.includes(location.pathname)
  const displayName = user?.name.trim() ?? ''
  const firstName = displayName.split(/\s+/)[0] || 'Account'
  const avatarInitials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part.charAt(0))
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'U'

  const sidebarWidth = collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_WIDTH
  const widthTransition = reduceMotion
    ? 'none'
    : theme.transitions.create('width', { duration: theme.transitions.duration.standard })

  return (
    <Box
      sx={{ minHeight: '100vh', display: { md: 'flex' }, backgroundColor: 'background.default' }}
    >
      <Box
        component="nav"
        aria-label="Main navigation"
        sx={{
          display: { xs: 'none', md: 'flex' },
          flexDirection: 'column',
          position: 'sticky',
          top: 0,
          height: '100vh',
          flexShrink: 0,
          overflowX: 'hidden',
          overflowY: 'auto',
          width: `${sidebarWidth}px`,
          transition: widthTransition,
          borderRight: 1,
          borderColor: 'divider',
          backgroundColor: 'background.paper',
        }}
      >
        <Stack
          direction={collapsed ? 'column' : 'row'}
          spacing={collapsed ? 1 : 0}
          sx={{
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
            px: 2,
            py: 2,
          }}
        >
          <Logo showText={!collapsed} />
          <IconButton
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            color="inherit"
            size="small"
          >
            {collapsed ? <ChevronRightOutlinedIcon /> : <ChevronLeftOutlinedIcon />}
          </IconButton>
        </Stack>
        <Divider />
        <List sx={{ flexGrow: 1, px: collapsed ? 1 : 1.5, py: 2 }}>
          {navigation.map((item) => (
            <Tooltip key={item.to} title={collapsed ? item.label : ''} placement="right">
              <ListItemButton
                component={RouterLink}
                to={navigationTarget(item.to)}
                selected={location.pathname === item.to}
                sx={{
                  justifyContent: collapsed ? 'center' : 'flex-start',
                  px: collapsed ? 1 : undefined,
                  borderRadius: 1.5,
                  mb: 0.5,
                }}
              >
                <ListItemIcon sx={{ minWidth: 40, justifyContent: 'center' }}>
                  {item.icon}
                </ListItemIcon>
                {!collapsed ? <ListItemText primary={item.label} /> : null}
              </ListItemButton>
            </Tooltip>
          ))}
        </List>
        <Divider />
        <List sx={{ px: collapsed ? 1 : 1.5, py: 2 }}>
          <Tooltip title={collapsed ? settingsItem.label : ''} placement="right">
            <ListItemButton
              component={RouterLink}
              to={navigationTarget(settingsItem.to)}
              selected={location.pathname === settingsItem.to}
              sx={{
                justifyContent: collapsed ? 'center' : 'flex-start',
                px: collapsed ? 1 : undefined,
                borderRadius: 1.5,
              }}
            >
              <ListItemIcon sx={{ minWidth: 40, justifyContent: 'center' }}>
                {settingsItem.icon}
              </ListItemIcon>
              {!collapsed ? <ListItemText primary={settingsItem.label} /> : null}
            </ListItemButton>
          </Tooltip>
        </List>
      </Box>

      <Box sx={{ flex: { md: 1 }, minWidth: 0, pb: { xs: 8, md: 0 } }}>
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
              <Button
                color="inherit"
                aria-label={`Account menu for ${firstName}`}
                aria-haspopup="menu"
                aria-expanded={Boolean(accountAnchor)}
                onClick={(event) => setAccountAnchor(event.currentTarget)}
                sx={{
                  gap: 1,
                  minWidth: 0,
                  px: 1,
                  textTransform: 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                <Avatar
                  sx={{
                    width: 32,
                    height: 32,
                    bgcolor: 'primary.main',
                    color: 'primary.contrastText',
                    fontSize: 14,
                  }}
                >
                  {avatarInitials}
                </Avatar>
                <Typography variant="body2" sx={{ display: { xs: 'none', sm: 'block' } }}>
                  Hi, {firstName}
                </Typography>
                <ArrowDropDownOutlinedIcon />
              </Button>
            </Stack>
          </Toolbar>
        </AppBar>

        <Menu
          anchorEl={accountAnchor}
          open={Boolean(accountAnchor)}
          onClose={() => setAccountAnchor(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        >
          <MenuItem component={RouterLink} to="/settings" onClick={() => setAccountAnchor(null)}>
            <ListItemIcon>
              <SettingsOutlinedIcon />
            </ListItemIcon>
            <ListItemText primary="Settings" />
          </MenuItem>
          <Divider />
          <MenuItem
            onClick={() => {
              setAccountAnchor(null)
              handleSignOut()
            }}
          >
            <ListItemIcon>
              <LogoutOutlinedIcon />
            </ListItemIcon>
            <ListItemText primary="Sign out" />
          </MenuItem>
        </Menu>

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
