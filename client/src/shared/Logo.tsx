import SavingsOutlinedIcon from '@mui/icons-material/SavingsOutlined'
import { Box, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'

interface LogoProps {
  /** Set to false to render only the logo mark, for example in a collapsed sidebar. */
  showText?: boolean
}

export function Logo({ showText = true }: LogoProps) {
  return (
    <Box
      component={RouterLink}
      to="/"
      aria-label="CoinTrail home"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1,
        color: 'text.primary',
        textDecoration: 'none',
        borderRadius: 1,
        '&:focus-visible': {
          outline: '2px solid',
          outlineColor: 'primary.main',
          outlineOffset: 3,
        },
      }}
    >
      <Box
        sx={{
          display: 'grid',
          placeItems: 'center',
          width: 36,
          height: 36,
          borderRadius: '50%',
          backgroundColor: 'primary.main',
          color: 'primary.contrastText',
          flexShrink: 0,
        }}
      >
        <SavingsOutlinedIcon aria-hidden sx={{ fontSize: 22 }} />
      </Box>
      {showText ? (
        <Typography
          component="span"
          sx={{
            fontSize: '1.15rem',
            fontWeight: 700,
            letterSpacing: '-0.01em',
            whiteSpace: 'nowrap',
          }}
        >
          CoinTrail
        </Typography>
      ) : null}
    </Box>
  )
}
