import { useRef, useState, type PointerEvent } from 'react'
import type { Category } from '../api/types'
import { clampPlacement, MAX_SCALE, MIN_SCALE, type Placement } from '../lib/placement'

export type PlacedItem = { category: Category; src: string } & Placement

/** Bottom is drawn first, then shoes, then the top over both. */
const Z_INDEX: Record<Category, number> = { BOTTOM: 1, SHOES: 2, TOP: 3 }
/** Width of an item at scale 1, as a share of the canvas width. */
/** The mannequin picture, shared with the landing demo. */
export const MANNEQUIN_SRC = '/mannequin-real.png'
const BASE_WIDTH = 50

interface Props<T extends PlacedItem> {
  items: T[]
  editable?: boolean
  onChange?(items: T[]): void
  /** For small previews in lists: the mannequin picture is decoration, not content. */
  decorative?: boolean
}

interface Drag {
  index: number
  offsetX: number
  offsetY: number
}

/** Generic so callers can keep extra data (product title, link, ...) on each item while it is moved around. */
export default function MannequinCanvas<T extends PlacedItem>({ items, editable = false, onChange, decorative = false }: Props<T>) {
  const canvasRef = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)

  function update(index: number, patch: Partial<Placement>) {
    const next = items.map((it, i) =>
      i === index ? { ...it, ...clampPlacement({ x: it.x, y: it.y, scale: it.scale, ...patch }) } : it,
    )
    onChange?.(next)
  }

  function pointerToFraction(e: { clientX: number; clientY: number }) {
    const rect = canvasRef.current!.getBoundingClientRect()
    return { fx: (e.clientX - rect.left) / rect.width, fy: (e.clientY - rect.top) / rect.height }
  }

  function onItemDown(e: PointerEvent, index: number) {
    if (!editable) return
    e.preventDefault()
    const { fx, fy } = pointerToFraction(e)
    setSelected(index)
    setDrag({ index, offsetX: fx - items[index].x, offsetY: fy - items[index].y })
  }

  function onMove(e: PointerEvent) {
    if (!editable || !drag) return
    const { fx, fy } = pointerToFraction(e)
    update(drag.index, { x: fx - drag.offsetX, y: fy - drag.offsetY })
  }

  const selectedItem = editable && selected !== null ? items[selected] : undefined

  return (
    <div className="mannequin-wrap">
      <div
        ref={canvasRef}
        data-testid="canvas"
        className="mannequin-canvas"
        style={{ position: 'relative', aspectRatio: '2 / 3', touchAction: 'none', userSelect: 'none' }}
        onPointerMove={onMove}
        onPointerUp={() => setDrag(null)}
        onPointerCancel={() => setDrag(null)}
      >
        <img
          src={MANNEQUIN_SRC}
          alt={decorative ? '' : '마네킹'}
          draggable={false}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        />
        {items.map((it, i) => (
          <img
            key={i}
            data-testid={`item-${it.category}`}
            src={it.src}
            alt=""
            draggable={false}
            loading={decorative ? 'lazy' : undefined}
            onPointerDown={(e) => onItemDown(e, i)}
            style={{
              position: 'absolute',
              left: `${it.x * 100}%`,
              top: `${it.y * 100}%`,
              width: `${BASE_WIDTH * it.scale}%`,
              transform: 'translate(-50%, -50%)',
              zIndex: Z_INDEX[it.category],
              cursor: editable ? 'grab' : 'default',
              outline: editable && selected === i ? '2px solid var(--accent)' : undefined,
            }}
          />
        ))}
      </div>
      {selectedItem && selected !== null && (
        <label>
          크기
          <input
            type="range"
            aria-label="크기"
            min={MIN_SCALE}
            max={MAX_SCALE}
            step={0.05}
            value={selectedItem.scale}
            onChange={(e) => update(selected, { scale: Number(e.target.value) })}
          />
        </label>
      )}
    </div>
  )
}
