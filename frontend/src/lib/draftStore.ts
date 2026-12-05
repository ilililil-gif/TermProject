import type { PlacedItemWithMeta } from './outfitItems'

export interface Draft {
  title: string
  items: PlacedItemWithMeta[]
}

const PREFIX = 'draft:'

/**
 * Keeps an unsaved editor state in sessionStorage, so a save that fails with 401 (expired login) does not lose the
 * work: after logging in again the editor restores it. `src` (a blob URL) is not trusted after a reload; callers
 * rebuild it from imageUrl.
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
