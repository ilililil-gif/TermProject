import type { Category, Outfit } from '../api/types'

export const CATEGORY_LABEL: Record<Category, string> = { TOP: '상의', BOTTOM: '하의', SHOES: '신발' }

export const CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[]

export function parseCategory(value: string | null): Category | null {
  return CATEGORIES.find((c) => c === value) ?? null
}

/** Sum of the item prices, or null when none of the items has a price. */
export function totalPrice(items: Outfit['items']): number | null {
  const priced = items.filter((i) => i.price != null)
  return priced.length === 0 ? null : priced.reduce((sum, i) => sum + (i.price ?? 0), 0)
}

const NEW_FOR_MS = 3 * 24 * 60 * 60 * 1000

export function isNew(createdAt: string, now = Date.now()): boolean {
  const t = Date.parse(createdAt)
  return !Number.isNaN(t) && now - t < NEW_FOR_MS
}

export const won = (n: number) => `${n.toLocaleString()}원`
