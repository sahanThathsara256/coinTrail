import { useCallback, useState } from 'react'

const STORAGE_KEY = 'cointrail.sidebar.collapsed'

function readStoredCollapsed(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true'
  } catch {
    // Storage can be unavailable (private mode, blocked cookies); start expanded.
    return false
  }
}

export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(readStoredCollapsed)

  const toggleCollapsed = useCallback(() => {
    setCollapsed((previous) => {
      const next = !previous
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next))
      } catch {
        // Persisting is best effort; the in-memory value still drives the UI.
      }
      return next
    })
  }, [])

  return { collapsed, toggleCollapsed }
}
