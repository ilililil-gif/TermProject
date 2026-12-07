import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, setUnauthorizedHandler } from '../src/api'

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn().mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
  vi.stubGlobal('fetch', fn)
  return fn
}

describe('api client', () => {
  beforeEach(() => {
    localStorage.clear()
    setUnauthorizedHandler(() => {})
  })
  afterEach(() => vi.unstubAllGlobals())

  it('api_throwsApiErrorWithCodeAndMessage', async () => {
    mockFetch(409, { code: 'X', message: 'M' })
    const err = await api<never>('/api/x').catch((e: ApiError) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.code).toBe('X')
    expect(err.message).toBe('M')
    expect(err.status).toBe(409)
  })

  it('api_on401_callsUnauthorizedHandler', async () => {
    mockFetch(401, { code: 'UNAUTHORIZED', message: 'no' })
    const handler = vi.fn()
    setUnauthorizedHandler(handler)
    await expect(api('/api/x')).rejects.toBeInstanceOf(ApiError)
    expect(handler).toHaveBeenCalledOnce()
  })

  it('api_attachesBearerTokenWhenStored', async () => {
    localStorage.setItem('token', 'abc')
    const fn = mockFetch(200, { ok: true })
    await api('/api/x')
    const headers = new Headers((fn.mock.calls[0][1] as RequestInit).headers)
    expect(headers.get('Authorization')).toBe('Bearer abc')
  })

  it('api_sendsJsonBodyAndNoAuthHeaderWithoutToken', async () => {
    const fn = mockFetch(201, { id: 1 })
    await api('/api/x', { method: 'POST', json: { a: 1 } })
    const init = fn.mock.calls[0][1] as RequestInit
    expect(init.body).toBe('{"a":1}')
    const headers = new Headers(init.headers)
    expect(headers.get('Content-Type')).toBe('application/json')
    expect(headers.has('Authorization')).toBe(false)
  })

  it('api_nonJsonErrorBody_stillThrowsApiError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>', { status: 502 })))
    const err = await api<never>('/api/x').catch((e: ApiError) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(502)
  })

  it('api_networkFailure_throwsApiErrorWithStatusZero', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('failed')))
    const err = await api<never>('/api/x').catch((e: ApiError) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(0)
  })
})
