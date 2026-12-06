import { Box, Card, Chip, Typography } from '@mui/material'
import type { ReactNode } from 'react'

interface PreviewFrameProps {
  title: string
  label: string
  children: ReactNode
}

/**
 * A labelled frame for the landing-page previews. The frame is exposed as one image to
 * assistive technology, so the visual mock-up does not read like real account data.
 */
export function PreviewFrame({ title, label, children }: PreviewFrameProps) {
  return (
    <Card role="img" aria-label={label} sx={{ overflow: 'hidden', height: '100%' }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          px: 2,
          py: 1.25,
          borderBottom: 1,
          borderColor: 'divider',
          backgroundColor: 'background.default',
        }}
      >
        <Typography variant="subtitle2" component="span">
          {title}
        </Typography>
        <Chip size="small" variant="outlined" label="Sample data" />
      </Box>
      <Box sx={{ p: { xs: 2, sm: 2.5 } }}>{children}</Box>
    </Card>
  )
}
