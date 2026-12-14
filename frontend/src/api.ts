export type Category = 'TOP' | 'BOTTOM' | 'SHOES' | 'ACCESSORY'
export type OutfitStatus = 'DRAFT' | 'PUBLISHED' | 'HIDDEN'
export type Gender = 'MALE' | 'FEMALE'
export type Season = 'SPRING' | 'SUMMER' | 'FALL' | 'WINTER'
export type Style = 'CASUAL' | 'STREET' | 'MINIMAL' | 'FORMAL' | 'SPORTY' | 'VINTAGE' | 'LOVELY' | 'DANDY'
export type Role = 'USER' | 'ADMIN'

export interface User {
  id: number
  username: string
  /** The name shown to others. */
  nickname: string
  role: Role
}

export interface LoginResponse {
  token: string
  user: User
}

export interface OutfitItem {
  id?: number
  category: Category
  title: string
  imageUrl: string
  linkUrl: string | null
  price: number | null
  x: number
  y: number
  scale: number
}

export interface Outfit {
  id: number
  title: string
  status: OutfitStatus
  ownerId: number
  ownerName: string
  items: OutfitItem[]
  likeCount: number
  likedByMe: boolean
  /** True when an admin hid it: the owner cannot publish it again. */
  hiddenByAdmin: boolean
  /** True when it was copied from someone else's: it can never be published. */
  copied: boolean
  createdAt: string
  seasons: Season[]
  styles: Style[]
  genders: Gender[]
}

export interface CatalogItem {
  id: string
  category: Category
  title: string
  imageUrl: string
  linkUrl: string | null
  price: number | null
  source: 'demo' | 'custom'
}

export interface AiStatus {
  enabled: boolean
  dailyLimit: number
  remainingToday: number
}

export interface AiPreviewResult {
  mimeType: string
  imageBase64: string
  remainingToday: number
  /** True when the picture was kept in the user's own pictures. */
  saved: boolean
}

/** A kept picture in the list; the image is fetched one at a time. */
export interface AiPictureSummary {
  id: number
  outfitId: number
  outfitTitle: string
  /** The name the body had when the picture was made; null for older pictures. */
  bodyName: string | null
  createdAt: string
}

export interface AiPictureData {
  mimeType: string
  imageBase64: string
}

// The login token lives only in this module's memory, never in browser storage, so reloading the page logs out.
let token: string | null = null
export const getToken = () => token
export function setToken(value: string | null): void {
  token = value
}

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

type ApiInit = RequestInit & { json?: unknown }

/** Same-origin call to our own backend. Server error messages are passed through unchanged. */
export async function api<T>(path: string, init: ApiInit = {}): Promise<T> {
  const { json, ...rest } = init
  const headers = new Headers(rest.headers)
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
  const hadToken = token !== null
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
