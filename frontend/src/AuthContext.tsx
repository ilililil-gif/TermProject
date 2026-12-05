import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, setUnauthorizedHandler, TOKEN_KEY } from './api/client'
import type { LoginResponse, User } from './api/types'

interface AuthState {
  user: User | null
  /** false until the stored token (if any) has been checked against /api/auth/me */
  ready: boolean
  login(username: string, password: string): Promise<void>
  signup(username: string, password: string): Promise<void>
  logout(): Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(() => !localStorage.getItem(TOKEN_KEY))

  const clear = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(clear)
    return () => setUnauthorizedHandler(() => {})
  }, [clear])

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return
    let cancelled = false
    api<User>('/api/auth/me')
      .then((u) => !cancelled && setUser(u))
      // A 401 is already handled by the unauthorized handler; other failures keep the token for a retry.
      .catch(() => {})
      .finally(() => !cancelled && setReady(true))
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    // A stale token must not be sent with the login request itself.
    const res = await api<LoginResponse>('/api/auth/login', { method: 'POST', json: { username, password } })
    localStorage.setItem(TOKEN_KEY, res.token)
    setUser(res.user)
    setReady(true)
  }, [])

  const signup = useCallback(
    async (username: string, password: string) => {
      await api<User>('/api/auth/signup', { method: 'POST', json: { username, password } })
      await login(username, password)
    },
    [login],
  )

  const logout = useCallback(async () => clear(), [clear])

  const value = useMemo(() => ({ user, ready, login, signup, logout }), [user, ready, login, signup, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
