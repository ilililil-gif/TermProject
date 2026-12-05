import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const removeBackground = vi.fn()
vi.mock('@imgly/background-removal', () => ({ removeBackground: (...a: unknown[]) => removeBackground(...a) }))

import { getCutout, resetCutoutCache } from './cutout'

const relayBlob = new Blob(['orig'], { type: 'image/jpeg' })
const cutBlob = new Blob(['cut'], { type: 'image/png' })

function stubFetch() {
  const fn = vi.fn().mockImplementation(async () => new Response(relayBlob, { status: 200 }))
  vi.stubGlobal('fetch', fn)
  return fn
}

describe('getCutout', () => {
  let created: Blob[]
  beforeEach(() => {
    created = []
    removeBackground.mockReset()
    resetCutoutCache()
    localStorage.clear()
    URL.createObjectURL = vi.fn((b: Blob) => {
      created.push(b)
      return `blob:${created.length}`
    })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('getCutout_preCut_skipsRemoval', async () => {
    const fetchFn = stubFetch()
    const res = await getCutout({ imageUrl: '/demo/top-1.png', preCut: true })
    expect(res).toEqual({ url: '/demo/top-1.png', removed: false })
    expect(removeBackground).not.toHaveBeenCalled()
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('getCutout_removesBackgroundViaRelayWithToken', async () => {
    localStorage.setItem('token', 'tok')
    const fetchFn = stubFetch()
    removeBackground.mockResolvedValue(cutBlob)
    const res = await getCutout({ imageUrl: 'https://shop.pstatic.net/a.jpg', preCut: false })
    expect(res.removed).toBe(true)
    expect(created).toContain(cutBlob)
    const [url, init] = fetchFn.mock.calls[0]
    expect(url).toBe('/api/catalog/image?url=' + encodeURIComponent('https://shop.pstatic.net/a.jpg'))
    expect(new Headers((init as RequestInit).headers).get('Authorization')).toBe('Bearer tok')
  })

  it('getCutout_cachesResult', async () => {
    stubFetch()
    removeBackground.mockResolvedValue(cutBlob)
    const item = { imageUrl: 'https://shop.pstatic.net/b.jpg', preCut: false }
    await getCutout(item)
    const second = await getCutout(item)
    expect(removeBackground).toHaveBeenCalledTimes(1)
    expect(second.removed).toBe(true)
  })

  it('getCutout_libraryThrows_fallsBackToOriginal', async () => {
    stubFetch()
    removeBackground.mockRejectedValue(new Error('model failed'))
    const res = await getCutout({ imageUrl: 'https://shop.pstatic.net/c.jpg', preCut: false })
    expect(res.removed).toBe(false)
    expect(created).toContainEqual(relayBlob)
  })

  it('getCutout_relayFails_fallsBackToImageUrl', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('no', { status: 502 })))
    const res = await getCutout({ imageUrl: 'https://shop.pstatic.net/d.jpg', preCut: false })
    expect(res).toEqual({ url: 'https://shop.pstatic.net/d.jpg', removed: false })
  })

  it('getCutout_timeout_fallsBackToOriginal', async () => {
    vi.useFakeTimers()
    stubFetch()
    removeBackground.mockReturnValue(new Promise(() => {}))
    const promise = getCutout({ imageUrl: 'https://shop.pstatic.net/e.jpg', preCut: false })
    await vi.advanceTimersByTimeAsync(20_000)
    const res = await promise
    expect(res.removed).toBe(false)
    expect(created).toContainEqual(relayBlob)
  })

  it('getCutout_failureIsNotCached', async () => {
    stubFetch()
    removeBackground.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(cutBlob)
    const item = { imageUrl: 'https://shop.pstatic.net/f.jpg', preCut: false }
    expect((await getCutout(item)).removed).toBe(false)
    expect((await getCutout(item)).removed).toBe(true)
  })
})
