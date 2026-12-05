import type { Outfit } from '../api/types'
import MannequinCanvas from './MannequinCanvas'

/**
 * A small, read-only picture of an outfit for lists. It shows the original product pictures without running the
 * background removal (too heavy for a whole page of outfits); the stylesheet blends white backgrounds into the grey.
 */
export default function OutfitThumb({ items }: { items: Outfit['items'] }) {
  return (
    <MannequinCanvas
      decorative
      items={items.map((i) => ({ category: i.category, src: i.imageUrl, x: i.x, y: i.y, scale: i.scale }))}
    />
  )
}
