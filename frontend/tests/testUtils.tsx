import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import App from '../src/App'
import { setToken } from '../src/api'

export type Reply = { status: number; body?: unknown }
export type Route = Reply | ((url: URL, init: RequestInit) => Reply)

/** Replaces fetch with a router keyed by "METHOD /path" (query string ignored). Records every call. */
export function mockApi(routes: Record<string, Route>) {
  const calls: { key: string; url: URL; init: RequestInit }[] = []
  const fn = vi.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input, 'http://localhost')
    const key = `${init.method ?? 'GET'} ${url.pathname}`
    calls.push({ key, url, init })
    const route = routes[key]
    if (!route) return new Response(JSON.stringify({ code: 'TEST', message: 'unmocked ' + key }), { status: 500 })
    const reply = typeof route === 'function' ? route(url, init) : route
    return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), {
      status: reply.status,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  vi.stubGlobal('fetch', fn)
  return {
    calls,
    called: (key: string) => calls.filter((c) => c.key === key),
    bodyOf: (key: string) => JSON.parse(String(calls.filter((c) => c.key === key).at(-1)?.init.body)),
  }
}

export const me = { id: 1, username: 'user1', nickname: '멋쟁이', role: 'USER' as const }

export function outfit(over: Record<string, unknown> = {}) {
  return {
    id: 1,
    title: '코디',
    status: 'DRAFT',
    ownerId: 1,
    ownerName: 'user1',
    items: [] as unknown[],
    likeCount: 0,
    likedByMe: false,
    hiddenByAdmin: false,
    copied: false,
    createdAt: '2026-12-05T00:00:00Z',
    seasons: [] as string[],
    styles: [] as string[],
    genders: [] as string[],
    ...over,
  }
}

export function serverItem(category: 'TOP' | 'BOTTOM' | 'SHOES', over: Record<string, unknown> = {}) {
  return {
    id: 1,
    category,
    title: `${category} 상품`,
    imageUrl: `https://shop.pstatic.net/${category}.jpg`,
    linkUrl: 'https://shop.example/p',
    price: 10000,
    x: 0.5,
    y: 0.5,
    scale: 1,
    ...over,
  }
}

export function renderApp(path: string, withToken = true) {
  setToken(withToken ? 'tok' : null)
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}
