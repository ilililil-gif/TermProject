import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { me, mockApi, outfit, renderApp } from '../testUtils'

const others = outfit({ id: 10, title: '남의 코디', status: 'PUBLISHED', ownerId: 2, ownerName: 'user2', likedByMe: true })

/** A copy request that never answers, so a second click lands while the first is still running. */
function slowCopy() {
  mockApi({
    'GET /api/auth/me': { status: 200, body: me },
    'GET /api/outfits/public': { status: 200, body: [others] },
    'GET /api/outfits/liked': { status: 200, body: [others] },
    'GET /api/outfits/10': { status: 200, body: others },
  })
  const answer = globalThis.fetch
  const copies = vi.fn()
  vi.stubGlobal('fetch', (input: string, init?: RequestInit) => {
    if (!input.endsWith('/api/outfits/10/copy')) return answer(input, init)
    copies()
    return new Promise<Response>(() => {})
  })
  return copies
}

describe('가져오기', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllGlobals())

  it.each(['/outfits', '/likes', '/outfits/10'])('%s: a second click while copying sends nothing more', async (path) => {
    const copies = slowCopy()
    renderApp(path)
    const button = await screen.findByRole('button', { name: '가져오기' })

    await userEvent.click(button)
    await userEvent.click(button)

    expect(copies).toHaveBeenCalledTimes(1)
    expect(button).toBeDisabled()
  })
})
