import type { Category } from '../api/types'

/** x, y: item center as a fraction (0..1) of the canvas; scale: 1 = default size. Same ranges the server accepts. */
export type Placement = { x: number; y: number; scale: number }

export const MIN_SCALE = 0.05
export const MAX_SCALE = 2

const DEFAULTS: Record<Category, Placement> = {
  TOP: { x: 0.5, y: 0.3, scale: 1 },
  BOTTOM: { x: 0.5, y: 0.6, scale: 1 },
  SHOES: { x: 0.5, y: 0.9, scale: 0.8 },
}

export function defaultPlacement(category: Category): Placement {
  return { ...DEFAULTS[category] }
}

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (Number.isNaN(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

export function clampPlacement(p: Placement): Placement {
  return {
    x: clamp(p.x, 0, 1, 0.5),
    y: clamp(p.y, 0, 1, 0.5),
    scale: clamp(p.scale, MIN_SCALE, MAX_SCALE, 1),
  }
}
