export const TOKEN_KEY = 'token'

export class ApiError extends Error {
  status: number
  code: string
  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

let onUnauthorized: () => void = () => {}

export function setUnauthorizedHandler(fn: () => void): void {
  onUnauthorized = fn
}

/** Authorization header for calls that cannot use api() (for example binary responses). */
export function authHeaders(): Record<string, string> {
  const token = localStorage.getItem(TOKEN_KEY)
  return token ? { Authorization: `Bearer ${token}` } : {}
}

type ApiInit = RequestInit & { json?: unknown }

/** Same-origin call to our own backend. Server error messages are passed through unchanged. */
export async function api<T>(path: string, init: ApiInit = {}): Promise<T> {
  const { json, ...rest } = init
  const headers = new Headers(rest.headers)
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (json !== undefined) {
    headers.set('Content-Type', 'application/json')
    rest.body = JSON.stringify(json)
  }

  let res: Response
  try {
    res = await fetch(path, { ...rest, headers })
  } catch {
    throw new ApiError(0, 'NETWORK', '서버에 연결할 수 없습니다')
  }

  if (!res.ok) {
    let code = 'ERROR'
    let message = `요청에 실패했습니다 (${res.status})`
    try {
      const body = await res.json()
      if (typeof body?.code === 'string') code = body.code
      if (typeof body?.message === 'string') message = body.message
    } catch {
      /* body was not JSON; keep the generic message */
    }
    if (res.status === 401) onUnauthorized()
    throw new ApiError(res.status, code, message)
  }

  if (res.status === 204) return undefined as T
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

/**
 * For pages open to visitors. A stale (expired) token is rejected with 401 even on public endpoints; api() has
 * already dropped it by then, so the one retry is made as a visitor instead of failing the whole page.
 */
export async function apiPublic<T>(path: string): Promise<T> {
  const hadToken = localStorage.getItem(TOKEN_KEY) !== null
  try {
    return await api<T>(path)
  } catch (e) {
    if (hadToken && e instanceof ApiError && e.status === 401) return api<T>(path)
    throw e
  }
}

/** Text to show the user for any thrown value: the server's own message when there is one. */
export function messageOf(e: unknown): string {
  return e instanceof ApiError ? e.message : '알 수 없는 오류가 발생했습니다'
}
