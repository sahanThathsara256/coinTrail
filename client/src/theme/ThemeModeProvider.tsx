import { CssBaseline, useMediaQuery } from '@mui/material'
import { ThemeProvider } from '@mui/material/styles'
import { useContext, useMemo, type ReactNode } from 'react'
import { AuthContext } from '../features/auth/auth-context'
import { createAppTheme } from './theme'

interface AppThemeProviderProps {
  children: ReactNode
}

/**
 * Follows the device colour scheme until the user picks a theme in Settings.
 * The preference is read from the cached session; signed-out pages follow the device.
 */
export function AppThemeProvider({ children }: AppThemeProviderProps) {
  const auth = useContext(AuthContext)
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)', { noSsr: true })
  const preference = auth?.user?.themePreference ?? 'SYSTEM'
  const mode =
    preference === 'DARK'
      ? 'dark'
      : preference === 'LIGHT'
        ? 'light'
        : prefersDark
          ? 'dark'
          : 'light'
  const theme = useMemo(() => createAppTheme(mode), [mode])

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  )
}
