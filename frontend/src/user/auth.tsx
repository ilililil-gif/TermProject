import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode, type FormEvent } from 'react'
import { api, messageOf, setUnauthorizedHandler, getToken, setToken, type LoginResponse, type User } from '../api'
import { Navigate, useLocation, useNavigate, Link, useSearchParams } from 'react-router-dom'
import PasswordInput from './PasswordInput'

interface AuthState {
  user: User | null
  /** false while a token that is already in memory is being checked. A page load starts with none, so in the app this
   * is always true; only tests set a token before the provider mounts. */
  ready: boolean
  login(username: string, password: string): Promise<void>
  signup(username: string, nickname: string, password: string): Promise<void>
  logout(): Promise<void>
  /** The old token stops working with the old password, so the new one replaces it. */
  changePassword(currentPassword: string, newPassword: string): Promise<void>
  /** Changes the name others see; the header follows at once. */
  rename(nickname: string): Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(() => !getToken())

  const clear = useCallback(() => {
    setToken(null)
    setUser(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(clear)
    return () => setUnauthorizedHandler(() => {})
  }, [clear])

  // Older versions kept the token in localStorage; remove one that is still there.
  useEffect(() => localStorage.removeItem('token'), [])

  useEffect(() => {
    if (!getToken()) return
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
    const res = await api<LoginResponse>('/api/auth/login', { method: 'POST', json: { username, password } })
    setToken(res.token)
    setUser(res.user)
    setReady(true)
  }, [])

  const signup = useCallback(
    async (username: string, nickname: string, password: string) => {
      await api<User>('/api/auth/signup', { method: 'POST', json: { username, nickname, password } })
      await login(username, password)
    },
    [login],
  )

  const logout = useCallback(async () => clear(), [clear])

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const res = await api<LoginResponse>('/api/auth/password', { method: 'PUT', json: { currentPassword, newPassword } })
    setToken(res.token)
  }, [])

  const rename = useCallback(async (nickname: string) => {
    setUser(await api<User>('/api/auth/me/nickname', { method: 'PUT', json: { nickname } }))
  }, [])

  const value = useMemo(
    () => ({ user, ready, login, signup, logout, changePassword, rename }),
    [user, ready, login, signup, logout, changePassword, rename],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

// Where to go after logging in, and what happens when a visitor without an account tries a members-only page or action.

/** Only same-site absolute paths are accepted as a return target (no open redirect). */
export function safeReturnTo(value: string | null): string {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/mine'
}

/** Keeps the return target when moving between the login and signup pages. */
export function withReturnTo(path: string, returnTo: string | null): string {
  return returnTo ? `${path}?returnTo=${encodeURIComponent(returnTo)}` : path
}

/** The login page URL that brings the user back to `pathname + search` afterwards. */
export function loginUrl(pathname: string, search = ''): string {
  return withReturnTo('/login', pathname + search)
}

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

/** Wraps a members-only page: visitors are sent to the login page, which brings them back afterwards. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <p>불러오는 중…</p>
  if (!user) {
    return <Navigate to={loginUrl(location.pathname, location.search)} replace />
  }
  return <>{children}</>
}

/** The login and signup pages share one form. */

interface Props {
  title: string
  submitLabel: string
  onSubmit(username: string, password: string, nickname: string): Promise<void>
  /** The signup page also asks for the name others will see. */
  askNickname?: boolean
  altText: string
  altTo: string
  altLabel: string
  /** Shown under the title, e.g. why a login is needed. */
  note?: string
}

function AuthForm({ title, submitLabel, onSubmit, askNickname, altText, altTo, altLabel, note }: Props) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [nickname, setNickname] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handle(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await onSubmit(username, password, nickname)
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handle} className="auth-form">
      <h2>{title}</h2>
      {note && <p className="auth-note">{note}</p>}
      <label>
        아이디
        <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
      </label>
      {askNickname && (
        <label>
          닉네임
          <input
            value={nickname}
            maxLength={10}
            className="nickname-input" placeholder="닉네임은 2~10글자까지 됩니다"
            onChange={(e) => setNickname(e.target.value)}
            autoComplete="nickname"
          />
        </label>
      )}
      <PasswordInput
        label="비밀번호"
        value={password}
        onChange={setPassword}
        autoComplete={submitLabel === '가입' ? 'new-password' : 'current-password'}
      />
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={busy}>
        {submitLabel}
      </button>
      <p>
        {altText} <Link to={altTo}>{altLabel}</Link>
      </p>
    </form>
  )
}

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const returnTo = params.get('returnTo')
  return (
    <AuthForm
      title="로그인"
      submitLabel="로그인"
      onSubmit={async (u, p) => {
        await login(u, p)
        navigate(safeReturnTo(returnTo), { replace: true })
      }}
      note={returnTo && returnTo !== '/' ? '이 기능은 로그인 후 쓸 수 있습니다' : undefined}
      altText="계정이 없나요?"
      altTo={withReturnTo('/signup', returnTo)}
      altLabel="회원가입"
    />
  )
}

export function SignupPage() {
  const { signup } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const returnTo = params.get('returnTo')
  return (
    <AuthForm
      title="회원가입"
      submitLabel="가입"
      askNickname
      onSubmit={async (u, p, nickname) => {
        await signup(u, nickname, p)
        navigate(safeReturnTo(returnTo), { replace: true })
      }}
      altText="이미 계정이 있나요?"
      altTo={withReturnTo('/login', returnTo)}
      altLabel="로그인"
    />
  )
}
