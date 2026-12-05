import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { loginUrl } from './lib/returnTo'

export default function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <p>불러오는 중…</p>
  if (!user) {
    return <Navigate to={loginUrl(location.pathname, location.search)} replace />
  }
  return <>{children}</>
}
