import type { OutfitItem } from '../api/types'
import type { PlacedItem } from '../components/MannequinCanvas'
import { getCutout } from './cutout'

/** An item on the canvas plus what the server needs to store it (original picture address and product info). */
export type PlacedItemWithMeta = PlacedItem & { title: string; imageUrl: string; linkUrl?: string; price?: number }

/** Demo pictures bundled with the app are already transparent. */
const isPreCut = (imageUrl: string) => imageUrl.startsWith('/demo/')

/** Saved outfits keep only the original picture address, so the cut-out is produced (or read from the cache) again. */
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

export async function toPlaced(item: ItemLike): Promise<PlacedItemWithMeta> {
  const { url } = await getCutout({ imageUrl: item.imageUrl, preCut: isPreCut(item.imageUrl) })
  return {
    category: item.category,
    src: url,
    x: item.x,
    y: item.y,
    scale: item.scale,
    title: item.title,
    imageUrl: item.imageUrl,
    linkUrl: item.linkUrl ?? undefined,
    price: item.price ?? undefined,
  }
}

export function toPlacedAll(items: ItemLike[]): Promise<PlacedItemWithMeta[]> {
  return Promise.all(items.map(toPlaced))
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
