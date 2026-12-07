import { Alert, Box, Divider, Stack } from '@mui/material'
import { useEffect, useRef, useState } from 'react'

const SCRIPT_URL = 'https://accounts.google.com/gsi/client'

let scriptPromise: Promise<void> | null = null

function loadGoogleIdentity(): Promise<void> {
  if (window.google) {
    return Promise.resolve()
  }

  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-google-identity]')

    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener(
        'error',
        () => reject(new Error('Google sign-in failed to load.')),
        {
          once: true,
        },
      )
      return
    }

    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.async = true
    script.defer = true
    script.dataset.googleIdentity = 'true'
    script.addEventListener('load', () => resolve(), { once: true })
    script.addEventListener(
      'error',
      () => {
        scriptPromise = null
        reject(new Error('Google sign-in failed to load.'))
      },
      { once: true },
    )
    document.head.appendChild(script)
  })

  return scriptPromise
}

interface GoogleSignInProps {
  onCredential: (credential: string) => void
}

export function GoogleSignIn({ onCredential }: GoogleSignInProps) {
  const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim()
  const containerRef = useRef<HTMLDivElement>(null)
  const credentialHandler = useRef(onCredential)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    credentialHandler.current = onCredential
  }, [onCredential])

  useEffect(() => {
    if (!clientId) {
      return
    }

    const container = containerRef.current
    if (!container) {
      return
    }

    let cancelled = false
    setFailed(false)

    loadGoogleIdentity()
      .then(() => {
        if (cancelled || !window.google) {
          return
        }

        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => {
            if (response.credential) {
              credentialHandler.current(response.credential)
            }
          },
        })
        window.google.accounts.id.renderButton(container, {
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          width: Math.min(container.clientWidth || 320, 400),
        })
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true)
        }
      })

    return () => {
      cancelled = true
      container.innerHTML = ''
    }
  }, [clientId])

  if (!clientId) {
    return null
  }

  if (failed) {
    return (
      <Alert severity="error">Google sign-in could not load. Refresh the page and try again.</Alert>
    )
  }

  return (
    <Stack spacing={2.5}>
      <Box
        ref={containerRef}
        aria-label="Continue with Google"
        sx={{ display: 'flex', justifyContent: 'center', minHeight: 44 }}
      />
      <Divider>or</Divider>
    </Stack>
  )
}
