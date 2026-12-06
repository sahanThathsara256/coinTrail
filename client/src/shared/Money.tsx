import { useTheme } from '@mui/material'
import Typography, { type TypographyProps } from '@mui/material/Typography'
import { formatMoney } from './format-money'

interface MoneyProps extends Omit<TypographyProps, 'children'> {
  minorUnits: number
  currency: string
  showSign?: boolean
}

export function Money({ minorUnits, currency, showSign = true, sx, ...rest }: MoneyProps) {
  const theme = useTheme()
  const sign = minorUnits > 0 ? '+' : minorUnits < 0 ? '−' : ''
  const value = formatMoney(Math.abs(minorUnits), currency)

  return (
    <Typography
      {...rest}
      sx={[
        {
          fontFamily: theme.typography.fontFamilyMono,
          fontVariantNumeric: 'tabular-nums',
          whiteSpace: 'nowrap',
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    >
      {showSign ? `${sign}${value}` : value}
    </Typography>
  )
}
