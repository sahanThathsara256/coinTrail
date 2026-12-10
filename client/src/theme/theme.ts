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
    page: '#FAF8F4',
    surface: '#FFFFFF',
    textPrimary: '#181A1F',
    textSecondary: '#626773',
    primary: '#D04608',
    onPrimary: '#FFFFFF',
    border: '#EAE6DF',
    error: '#C62828',
    success: '#15803D',
    warning: '#B45309',
    info: '#0E74C8',
    income: '#0E74C8',
    expense: '#D04608',
    inputBorder: '#8A867E',
    chart: ['#EA580C', '#1683E2', '#16A34A', '#D97706', '#7C3AED', '#0D9488', '#DB2777', '#6B7280'],
  },
  dark: {
    page: '#121110',
    surface: '#1C1A18',
    textPrimary: '#F4F1EC',
    textSecondary: '#B2ABA0',
    primary: '#FB923C',
    onPrimary: '#1A120B',
    border: '#2E2A25',
    error: '#FF8F85',
    success: '#4ADE80',
    warning: '#FBBF24',
    info: '#60A5FA',
    income: '#60A5FA',
    expense: '#FB923C',
    inputBorder: '#7A7267',
    chart: ['#FB923C', '#60A5FA', '#4ADE80', '#FBBF24', '#A78BFA', '#2DD4BF', '#F472B6', '#A1A1AA'],
  },
}

export function createAppTheme(mode: PaletteMode) {
  const colors = palettes[mode]
  const cardShadow =
    mode === 'light' ? '0 1px 3px rgba(24, 26, 31, 0.04)' : '0 1px 3px rgba(0, 0, 0, 0.25)'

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
    shape: { borderRadius: 8 },
    typography: {
      fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
      fontFamilyMono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      h1: {
        fontSize: 'clamp(2.25rem, 5vw, 3.25rem)',
        lineHeight: 1.08,
        fontWeight: 700,
        letterSpacing: '-0.025em',
      },
      h2: {
        fontSize: 'clamp(1.625rem, 3vw, 2.125rem)',
        lineHeight: 1.15,
        fontWeight: 700,
        letterSpacing: '-0.02em',
      },
      h3: { fontSize: '1.25rem', lineHeight: 1.25, fontWeight: 700, letterSpacing: '-0.015em' },
      h4: { fontSize: '1.125rem', lineHeight: 1.3, fontWeight: 600, letterSpacing: '-0.01em' },
      h5: { fontSize: '1.0625rem', lineHeight: 1.35, fontWeight: 600 },
      h6: { fontSize: '0.95rem', lineHeight: 1.4, fontWeight: 600 },
      subtitle1: { fontSize: '1rem', lineHeight: 1.5, fontWeight: 600 },
      subtitle2: { fontSize: '0.875rem', lineHeight: 1.5, fontWeight: 600 },
      body1: { fontSize: '0.975rem', lineHeight: 1.6 },
      body2: { fontSize: '0.875rem', lineHeight: 1.55 },
      button: { fontSize: '0.9375rem', fontWeight: 600, textTransform: 'none' },
      caption: { fontSize: '0.75rem', lineHeight: 1.45 },
      overline: { fontSize: '0.75rem', lineHeight: 1.5, fontWeight: 700, letterSpacing: '0.1em' },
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
            backgroundColor: alpha(theme.palette.background.paper, 0.94),
            backgroundImage: 'none',
            borderBottom: `1px solid ${theme.palette.divider}`,
            backdropFilter: 'blur(12px)',
          }),
        },
      },
      MuiPaper: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: { backgroundImage: 'none' },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: ({ theme }) => ({
            borderRadius: 14,
            border: `1px solid ${theme.palette.divider}`,
            boxShadow: cardShadow,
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
            minHeight: 42,
            borderRadius: 8,
            paddingInline: 18,
            textTransform: 'none',
          },
          sizeLarge: {
            minHeight: 46,
            paddingInline: 24,
            fontSize: '0.975rem',
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { borderRadius: 8, fontWeight: 500 },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: ({ theme }) => ({
            borderRadius: 10,
            color: theme.palette.text.secondary,
            '& .MuiListItemIcon-root': {
              color: theme.palette.text.secondary,
            },
            '& .MuiListItemText-primary': {
              fontSize: '0.9125rem',
              fontWeight: 500,
            },
            '&:hover': {
              backgroundColor: alpha(theme.palette.primary.main, 0.06),
              color: theme.palette.text.primary,
              '& .MuiListItemIcon-root': {
                color: theme.palette.text.primary,
              },
            },
            '&.Mui-selected': {
              backgroundColor: alpha(theme.palette.primary.main, 0.12),
              color: theme.palette.primary.main,
              '& .MuiListItemIcon-root': {
                color: theme.palette.primary.main,
              },
              '& .MuiListItemText-primary': {
                fontWeight: 600,
              },
              '&:hover': {
                backgroundColor: alpha(theme.palette.primary.main, 0.16),
              },
            },
          }),
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          notchedOutline: ({ theme }) => ({ borderColor: theme.palette.inputBorder }),
          root: ({ theme }) => ({
            borderRadius: 8,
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
