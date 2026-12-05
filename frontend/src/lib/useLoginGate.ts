import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { loginUrl } from './returnTo'

/**
 * Visitors may browse, but acting (like, copy, ...) needs an account. Call the returned function before such an
 * action: it returns true when the user is logged in, otherwise it sends them to the login page, which brings
 * them back here afterwards, and returns false.
 */
export function useLoginGate(): () => boolean {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  return useCallback(() => {
    if (user) return true
    navigate(loginUrl(location.pathname, location.search))
    return false
  }, [user, navigate, location.pathname, location.search])
}
