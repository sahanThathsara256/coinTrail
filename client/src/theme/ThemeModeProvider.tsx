import { CssBaseline, useMediaQuery } from '@mui/material'
import { ThemeProvider } from '@mui/material/styles'
import { useMemo, type ReactNode } from 'react'
import { createAppTheme } from './theme'

interface AppThemeProviderProps {
  children: ReactNode
}

/**
 * Follows the device colour scheme until the Settings page adds a user override.
 * Both themes are defined in `theme.ts`; components only use theme tokens.
 */
export function AppThemeProvider({ children }: AppThemeProviderProps) {
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)', { noSsr: true })
  const theme = useMemo(() => createAppTheme(prefersDark ? 'dark' : 'light'), [prefersDark])

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  )
}
