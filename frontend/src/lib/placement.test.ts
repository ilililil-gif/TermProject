import { describe, expect, it } from 'vitest'
import { clampPlacement, defaultPlacement } from './placement'

describe('placement', () => {
  it('defaultPlacement_orderedTopAboveBottomAboveShoes', () => {
    const top = defaultPlacement('TOP')
    const bottom = defaultPlacement('BOTTOM')
    const shoes = defaultPlacement('SHOES')
    expect(top.y).toBeLessThan(bottom.y)
    expect(bottom.y).toBeLessThan(shoes.y)
    for (const p of [top, bottom, shoes]) {
      expect(p.x).toBeGreaterThanOrEqual(0)
      expect(p.x).toBeLessThanOrEqual(1)
      expect(p.y).toBeGreaterThanOrEqual(0)
      expect(p.y).toBeLessThanOrEqual(1)
    }
  })

  it('clampPlacement_clampsOutOfRangeAndNaN', () => {
    expect(clampPlacement({ x: -3, y: 9, scale: 50 })).toEqual({ x: 0, y: 1, scale: 2 })
    expect(clampPlacement({ x: 0.4, y: 0.6, scale: 0 })).toEqual({ x: 0.4, y: 0.6, scale: 0.05 })
    expect(clampPlacement({ x: NaN, y: NaN, scale: NaN })).toEqual({ x: 0.5, y: 0.5, scale: 1 })
    expect(clampPlacement({ x: Infinity, y: -Infinity, scale: Infinity })).toEqual({ x: 1, y: 0, scale: 2 })
  })
})
