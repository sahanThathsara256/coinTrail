import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { FullPageLoader } from '../../shared/FullPageLoader'
import { useAuth } from './use-auth'

export function RequireAuth() {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return <FullPageLoader label="Checking your session" />
  }

  if (!user) {
    return (
      <Navigate to="/sign-in" replace state={{ from: `${location.pathname}${location.search}` }} />
    )
  }

  return <Outlet />
}
