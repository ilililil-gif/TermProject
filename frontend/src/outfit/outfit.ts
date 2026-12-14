import type { Gender, Season, Style } from '../api'
import type { Category, OutfitItem, CatalogItem } from '../api'

export const CATEGORY_LABEL: Record<Category, string> = { TOP: '상의', BOTTOM: '하의', SHOES: '신발', ACCESSORY: '악세서리' }

export const CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[]

/** In display order: top, bottoms, shoes, then the accessories (an outfit may hold several of those). */
export function inCategoryOrder<T extends { category: Category }>(items: T[]): T[] {
  return CATEGORIES.flatMap((c) => items.filter((i) => i.category === c))
}

/** Sum of the item prices, or null when none of the items has a price. */
export function totalPrice(items: { price?: number | null }[]): number | null {
  const priced = items.filter((i) => i.price != null)
  return priced.length === 0 ? null : priced.reduce((sum, i) => sum + (i.price ?? 0), 0)
}

const NEW_FOR_MS = 3 * 24 * 60 * 60 * 1000

export function isNew(createdAt: string, now = Date.now()): boolean {
  const t = Date.parse(createdAt)
  return !Number.isNaN(t) && now - t < NEW_FOR_MS
}

/** The day an outfit was made, in the reader's own time zone: "2026.12.05". Empty when the value is not a date. */
export function madeOn(createdAt: string): string {
  const d = new Date(createdAt)
  if (Number.isNaN(d.getTime())) return ''
  const two = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())}`
}

export const won =(n: number) => `${n.toLocaleString()}원`

/** x, y: item center as a fraction (0..1) of the canvas; scale: 1 = default size. Same ranges the server accepts. */
export type Placement = { x: number; y: number; scale: number }

/**
 * An item with the placement the server stores. The mannequin is no longer drawn in the editor, so new items keep the
 * default placement.
 */
export type PlacedItem = { category: Category; imageUrl: string } & Placement

const DEFAULTS: Record<Category, Placement> = {
  TOP: { x: 0.5, y: 0.3, scale: 1 },
  BOTTOM: { x: 0.5, y: 0.6, scale: 1 },
  SHOES: { x: 0.5, y: 0.9, scale: 0.8 },
  ACCESSORY: { x: 0.8, y: 0.5, scale: 0.3 },
}

export function defaultPlacement(category: Category): Placement {
  return { ...DEFAULTS[category] }
}

/** An item of an outfit plus what the server needs to store it (picture address and product info). */
export type PlacedItemWithMeta = PlacedItem & { title: string; linkUrl?: string; price?: number }

/** What a saved outfit item looks like (the server's shape, with optional product info). */
export type ItemLike = {
  category: OutfitItem['category']
  title: string
  imageUrl: string
  linkUrl?: string | null
  price?: number | null
  x: number
  y: number
  scale: number
}

export function toPlaced(items: ItemLike[]): PlacedItemWithMeta[] {
  return items.map((item) => ({
    category: item.category,
    x: item.x,
    y: item.y,
    scale: item.scale,
    title: item.title,
    imageUrl: item.imageUrl,
    linkUrl: item.linkUrl ?? undefined,
    price: item.price ?? undefined,
  }))
}

export function toRequestItems(items: PlacedItemWithMeta[]) {
  return items.map((i) => ({
    category: i.category,
    title: i.title,
    imageUrl: i.imageUrl,
    linkUrl: i.linkUrl ?? null,
    price: i.price ?? null,
    x: i.x,
    y: i.y,
    scale: i.scale,
  }))
}

export interface Draft {
  title: string
  items: PlacedItemWithMeta[]
  seasons?: Season[]
  styles?: Style[]
  genders?: Gender[]
}

const PREFIX = 'draft:'

/**
 * Keeps an unsaved editor state in sessionStorage, so a save that fails with 401 (expired login) does not lose the
 * work: after logging in again the editor restores it.
 */
export const draftStore = {
  save(key: string, draft: Draft): void {
    try {
      sessionStorage.setItem(PREFIX + key, JSON.stringify(draft))
    } catch {
      /* storage full or unavailable: the draft is simply not kept */
    }
  },
  load(key: string): Draft | null {
    try {
      const raw = sessionStorage.getItem(PREFIX + key)
      if (!raw) return null
      const parsed = JSON.parse(raw)
      if (typeof parsed?.title !== 'string' || !Array.isArray(parsed.items)) return null
      return parsed as Draft
    } catch {
      return null
    }
  },
  clear(key: string): void {
    sessionStorage.removeItem(PREFIX + key)
  },
  clearAll(): void {
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => sessionStorage.removeItem(k))
  },
}

/** Same limits as the backend (OutfitService), so a bad value is caught here instead of when the outfit is saved. */
const MAX_TITLE = 200
const MAX_URL = 1000
// Same shops the server accepts for item images (app.image-proxy.allowed-host-suffixes); keep both lists in step.
const IMAGE_HOST_SUFFIXES = ['pstatic.net', 'msscdn.net']

export interface CustomItemInput {
  title: string
  price: string
  imageUrl: string
  linkUrl: string
}

export type CustomItemResult = { item: CatalogItem } | { error: string }

/** Musinsa's product search for a category, opened in a new tab: the product itself is added by its picture address. */
export function musinsaSearchUrl(category: Category): string {
  return `https://www.musinsa.com/search/goods?keyword=${encodeURIComponent(CATEGORY_LABEL[category])}`
}

/**
 * A Musinsa product picture lives at .../goods_img/<date>/<product id>/<file> or .../prd_img/<date>/<product id>/<file>,
 * and the product page at /products/<id> (checked on one product of each kind: the page's own picture has the same id).
 * Any other address gives no link.
 */
export function musinsaProductLink(imageUrl: string): string | null {
  const match = /^https:\/\/image\.msscdn\.net\/[^?#]*\/(?:goods_img|prd_img)\/\d+\/(\d+)\//.exec(imageUrl.trim())
  return match ? `https://www.musinsa.com/products/${match[1]}` : null
}

/** A picture the AI cut out on our server; the server accepts it like an https picture. */
export const isCutoutPath = (value: string) => /^\/api\/cutouts\/(\d{1,18}|[0-9a-f-]{36})$/.test(value)

function isHttps(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:' && value.length <= MAX_URL
  } catch {
    return false
  }
}

function isShopImageHost(value: string): boolean {
  const host = new URL(value).hostname
  return IMAGE_HOST_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`))
}

/** Turns what the user pasted into a catalog item that goes through the same picking flow as an example item. */
export function buildCustomItem(category: Category, input: CustomItemInput): CustomItemResult {
  const imageUrl = input.imageUrl.trim()
  if (!isHttps(imageUrl)) {
    return { error: '이미지 주소는 https://로 시작해야 합니다' }
  }
  if (!isShopImageHost(imageUrl)) {
    return { error: '이미지는 네이버(pstatic.net)나 무신사(msscdn.net) 주소만 쓸 수 있습니다' }
  }
  const title = input.title.trim()
  if (!title) {
    return { error: '상품명을 입력해 주세요' }
  }
  if (title.length > MAX_TITLE) {
    return { error: `상품명은 ${MAX_TITLE}자 이하로 입력해 주세요` }
  }
  const priceText = input.price.replace(/[,\s원]/g, '')
  if (!priceText) {
    return { error: '가격을 입력해 주세요' }
  }
  const price = Number(priceText)
  if (!Number.isInteger(price) || price < 0) {
    return { error: '가격은 0 이상의 숫자로 입력해 주세요' }
  }
  // Left empty, the product link is worked out from a Musinsa picture address.
  const linkUrl = input.linkUrl.trim() || musinsaProductLink(imageUrl) || ''
  if (!linkUrl) {
    return { error: '상품 링크를 입력해 주세요' }
  }
  if (!isHttps(linkUrl)) {
    return { error: '상품 링크는 https://로 시작해야 합니다' }
  }
  return {
    item: {
      id: `custom:${Date.now()}`,
      category,
      title,
      imageUrl,
      linkUrl,
      price,
      source: 'custom',
    },
  }
}

// Kept per account: the same browser can be used by several people, and each only sees what they added themselves.
const STORE_KEY = 'customItems'
const storeKey = (owner: number) => `${STORE_KEY}:${owner}`
const MAX_KEPT = 30

/** Only entries with every field the picker needs: anything older or edited by hand is skipped. */
function isCustomItem(i: unknown): i is CatalogItem {
  if (typeof i !== 'object' || i === null) return false
  const c = i as Record<string, unknown>
  return (
    c.source === 'custom' &&
    typeof c.id === 'string' &&
    typeof c.title === 'string' &&
    c.title.trim() !== '' &&
    typeof c.imageUrl === 'string' &&
    (isHttps(c.imageUrl) || isCutoutPath(c.imageUrl)) &&
    CATEGORIES.includes(c.category as Category)
  )
}

/** Items this account added by hand, newest first. They stay in this browser so the list is still there after a reload. */
export function loadCustomItems(owner: number): CatalogItem[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storeKey(owner)) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter(isCustomItem) : []
  } catch {
    return []
  }
}

function storeList<T>(key: string, list: T[]): T[] {
  try {
    localStorage.setItem(key, JSON.stringify(list))
  } catch {
    // Storage full or blocked: the list just lasts until the page is closed.
  }
  return list
}

const storeCustomItems = (owner: number, items: CatalogItem[]) => storeList(storeKey(owner), items)

/** Puts the item first. The same picture added again moves up instead of appearing twice. */
export function rememberCustomItem(owner: number, item: CatalogItem): CatalogItem[] {
  return storeCustomItems(
    owner,
    [item, ...loadCustomItems(owner).filter((i) => !(i.category === item.category && i.imageUrl === item.imageUrl))].slice(0, MAX_KEPT),
  )
}

/** Takes an added item out of the list. An outfit that already uses it keeps its own copy. */
export function forgetCustomItem(owner: number, id: string): CatalogItem[] {
  return storeCustomItems(owner, loadCustomItems(owner).filter((i) => i.id !== id))
}

/** Puts the pieces of a copied outfit that this account does not have yet into its own list. Example items (/demo pictures) are on everyone's list already, so they are skipped. */
export function addItemsOfCopy(owner: number, items: OutfitItem[]): void {
  const have = loadCustomItems(owner)
  const fresh: CatalogItem[] = []
  items.forEach((piece, n) => {
    const item: CatalogItem = {
      id: `custom:${Date.now()}-${n}`,
      category: piece.category,
      title: piece.title,
      imageUrl: piece.imageUrl,
      linkUrl: piece.linkUrl,
      price: piece.price,
      source: 'custom',
    }
    const known = [...have, ...fresh].some((i) => i.category === item.category && i.imageUrl === item.imageUrl)
    if (isCustomItem(item) && !known) fresh.push(item)
  })
  if (fresh.length > 0) storeCustomItems(owner, [...fresh, ...have].slice(0, MAX_KEPT))
}

const HIDDEN_KEY = 'hiddenCatalogItems'
const hiddenKey = (owner: number) => `${HIDDEN_KEY}:${owner}`

/** Example items this account deleted. They are only hidden in this browser: the server keeps them for everyone else. */
export function loadHiddenItemIds(owner: number): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(hiddenKey(owner)) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

export function hideExampleItem(owner: number, id: string): string[] {
  return storeList(hiddenKey(owner), [...loadHiddenItemIds(owner).filter((i) => i !== id), id])
}

export function showHiddenItems(owner: number): string[] {
  return storeList<string>(hiddenKey(owner), [])
}

/** The four boxes on "my outfits", in the order shown. */
export const GROUPS = [
  { key: 'public', label: '공개', hint: '누구나 볼 수 있어요.' },
  { key: 'draft', label: '임시저장', hint: '공개 목록에는 안 나와요. 고친 뒤 저장하면 공개나 비공개를 고를 수 있어요.' },
  { key: 'copy', label: '복사', hint: '다른 사람의 코디를 가져온 것. 공개할 수 없어요.' },
  { key: 'private', label: '비공개', hint: '저장을 마쳤지만 다른 사용자에게는 안 보여요. 공개로 바꿀 수 있어요.' },
] as const

export function groupOf(outfit: { status: 'DRAFT' | 'PUBLISHED' | 'HIDDEN'; copied: boolean }) {
  const [published, draft, copy, hidden] = GROUPS
  if (outfit.status === 'PUBLISHED') return published
  if (outfit.status === 'HIDDEN') return hidden
  return outfit.copied ? copy : draft
}
