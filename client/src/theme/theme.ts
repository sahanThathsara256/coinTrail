import type { PaletteMode } from '@mui/material'
import {
  alpha,
  createTheme,
  type PaletteColor,
  type SimplePaletteColorOptions,
} from '@mui/material/styles'

declare module '@mui/material/styles' {
  interface Palette {
    income: PaletteColor
    expense: PaletteColor
    inputBorder: string
    chart: string[]
  }

  interface PaletteOptions {
    income?: SimplePaletteColorOptions
    expense?: SimplePaletteColorOptions
    inputBorder?: string
    chart?: string[]
  }

  interface TypographyVariants {
    fontFamilyMono: string
  }

  interface TypographyVariantsOptions {
    fontFamilyMono?: string
  }
}

interface AppPalette {
  page: string
  surface: string
  textPrimary: string
  textSecondary: string
  primary: string
  onPrimary: string
  border: string
  error: string
  success: string
  warning: string
  info: string
  income: string
  expense: string
  inputBorder: string
  chart: readonly [string, string, string, string, string, string, string, string]
}

const palettes: Record<PaletteMode, AppPalette> = {
  light: {
    page: '#F4F6FA',
    surface: '#FFFFFF',
    textPrimary: '#1B2433',
    textSecondary: '#586274',
    primary: '#1D5FD0',
    onPrimary: '#FFFFFF',
    border: '#D5DBE5',
    error: '#C62828',
    success: '#1B7F46',
    warning: '#A65F00',
    info: '#0B6B94',
    income: '#1B7F46',
    expense: '#B73E1F',
    inputBorder: '#808A9C',
    chart: ['#1D5FD0', '#D17B00', '#1B7F46', '#B73E1F', '#8250C4', '#0B87A8', '#B8386B', '#6B7280'],
  },
  dark: {
    page: '#0E1420',
    surface: '#161E2D',
    textPrimary: '#E7ECF4',
    textSecondary: '#9FABBD',
    primary: '#7DA9FF',
    onPrimary: '#0E1420',
    border: '#2A3447',
    error: '#FF8F85',
    success: '#5FD08D',
    warning: '#F0B24B',
    info: '#63C5EE',
    income: '#5FD08D',
    expense: '#FF9B78',
    inputBorder: '#667389',
    chart: ['#7DA9FF', '#F0B24B', '#5FD08D', '#FF9B78', '#C3A1FF', '#63C5EE', '#F08BB4', '#A3ADBC'],
  },
}

export function createAppTheme(mode: PaletteMode) {
  const colors = palettes[mode]

  return createTheme({
    palette: {
      mode,
      background: { default: colors.page, paper: colors.surface },
      text: { primary: colors.textPrimary, secondary: colors.textSecondary },
      primary: { main: colors.primary, contrastText: colors.onPrimary },
      divider: colors.border,
      error: { main: colors.error },
      success: { main: colors.success },
      warning: { main: colors.warning },
      info: { main: colors.info },
      income: { main: colors.income },
      expense: { main: colors.expense },
      inputBorder: colors.inputBorder,
      chart: [...colors.chart],
    },
    shape: { borderRadius: 6 },
    typography: {
      fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
      fontFamilyMono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      h1: {
        fontSize: 'clamp(2.5rem, 6vw, 3.75rem)',
        lineHeight: 1.05,
        fontWeight: 700,
        letterSpacing: '-0.03em',
      },
      h2: {
        fontSize: 'clamp(1.75rem, 3vw, 2.25rem)',
        lineHeight: 1.15,
        fontWeight: 700,
        letterSpacing: '-0.02em',
      },
      h3: { fontSize: '1.5rem', lineHeight: 1.25, fontWeight: 600 },
      h4: { fontSize: '1.25rem', lineHeight: 1.3, fontWeight: 600 },
      h5: { fontSize: '1.125rem', lineHeight: 1.35, fontWeight: 600 },
      h6: { fontSize: '1rem', lineHeight: 1.4, fontWeight: 600 },
      subtitle1: { fontSize: '1rem', lineHeight: 1.5, fontWeight: 600 },
      subtitle2: { fontSize: '0.875rem', lineHeight: 1.5, fontWeight: 600 },
      body1: { fontSize: '1rem', lineHeight: 1.6 },
      body2: { fontSize: '0.875rem', lineHeight: 1.6 },
      button: { fontSize: '0.9375rem', fontWeight: 600 },
      caption: { fontSize: '0.75rem', lineHeight: 1.5 },
      overline: { fontSize: '0.75rem', lineHeight: 1.5, fontWeight: 700, letterSpacing: '0.12em' },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: (theme) => ({
          html: {
            WebkitFontSmoothing: 'antialiased',
            MozOsxFontSmoothing: 'grayscale',
          },
          body: {
            backgroundColor: theme.palette.background.default,
            color: theme.palette.text.primary,
          },
          '::selection': {
            backgroundColor: alpha(theme.palette.primary.main, 0.2),
          },
        }),
      },
      MuiAppBar: {
        defaultProps: { elevation: 0, color: 'inherit' },
        styleOverrides: {
          root: ({ theme }) => ({
            backgroundColor: alpha(theme.palette.background.paper, 0.9),
            backgroundImage: 'none',
            borderBottom: `1px solid ${theme.palette.divider}`,
            backdropFilter: 'blur(12px)',
          }),
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: { backgroundImage: 'none' },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: ({ theme }) => ({
            borderRadius: 12,
            border: `1px solid ${theme.palette.divider}`,
          }),
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: { borderRadius: 16 },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            minHeight: 44,
            borderRadius: 6,
            paddingInline: 20,
          },
          sizeLarge: {
            minHeight: 48,
            paddingInline: 28,
            fontSize: '1rem',
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { borderRadius: 6, fontWeight: 500 },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          notchedOutline: ({ theme }) => ({ borderColor: theme.palette.inputBorder }),
          root: ({ theme }) => ({
            '&:hover .MuiOutlinedInput-notchedOutline': {
              borderColor: theme.palette.text.secondary,
            },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
              borderColor: theme.palette.primary.main,
              borderWidth: 2,
            },
          }),
        },
      },
      MuiLinearProgress: {
        styleOverrides: {
          root: ({ theme }) => ({
            height: 8,
            borderRadius: 6,
            backgroundColor: alpha(theme.palette.primary.main, 0.12),
          }),
          bar: { borderRadius: 6 },
        },
      },
      MuiLink: {
        defaultProps: { underline: 'hover' },
      },
      MuiTooltip: {
        defaultProps: { arrow: true },
      },
    },
  })
}
