import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import MannequinCanvas, { type PlacedItem } from './MannequinCanvas'

const items: PlacedItem[] = [
  { category: 'TOP', src: '/top.png', x: 0.5, y: 0.3, scale: 1 },
  { category: 'BOTTOM', src: '/bottom.png', x: 0.5, y: 0.6, scale: 1 },
  { category: 'SHOES', src: '/shoes.png', x: 0.5, y: 0.9, scale: 1 },
]

function mockRect(el: HTMLElement) {
  el.getBoundingClientRect = () =>
    ({ left: 100, top: 50, width: 200, height: 300, right: 300, bottom: 350, x: 100, y: 50, toJSON() {} }) as DOMRect
}

describe('MannequinCanvas', () => {
  it('canvas_rendersMannequinAndOneImagePerItem', () => {
    render(<MannequinCanvas items={items} />)
    expect(screen.getByAltText('마네킹')).toBeInTheDocument()
    expect(screen.getAllByTestId(/^item-/)).toHaveLength(3)
  })

  it('canvas_layersBottomShoesTop', () => {
    render(<MannequinCanvas items={items} />)
    const z = (id: string) => Number(screen.getByTestId(id).style.zIndex)
    expect(z('item-BOTTOM')).toBeLessThan(z('item-SHOES'))
    expect(z('item-SHOES')).toBeLessThan(z('item-TOP'))
  })

  it('drag_updatesPositionAndClamps', () => {
    const onChange = vi.fn()
    render(<MannequinCanvas items={items} editable onChange={onChange} />)
    const canvas = screen.getByTestId('canvas')
    mockRect(canvas)
    const top = screen.getByTestId('item-TOP')
    // item center is at (200, 140) on screen; grab exactly the center
    fireEvent.pointerDown(top, { clientX: 200, clientY: 140, pointerId: 1 })
    fireEvent.pointerMove(canvas, { clientX: 250, clientY: 200, pointerId: 1 })
    let last = onChange.mock.calls.at(-1)![0] as PlacedItem[]
    expect(last[0].x).toBeCloseTo(0.75)
    expect(last[0].y).toBeCloseTo(0.5)
    fireEvent.pointerMove(canvas, { clientX: 9999, clientY: -9999, pointerId: 1 })
    last = onChange.mock.calls.at(-1)![0] as PlacedItem[]
    expect(last[0].x).toBe(1)
    expect(last[0].y).toBe(0)
    fireEvent.pointerUp(canvas, { pointerId: 1 })
    const calls = onChange.mock.calls.length
    fireEvent.pointerMove(canvas, { clientX: 150, clientY: 150, pointerId: 1 })
    expect(onChange.mock.calls.length).toBe(calls)
  })

  it('scaleSlider_updatesScale', () => {
    const onChange = vi.fn()
    render(<MannequinCanvas items={items} editable onChange={onChange} />)
    expect(screen.queryByLabelText('크기')).toBeNull()
    fireEvent.pointerDown(screen.getByTestId('item-BOTTOM'), { clientX: 0, clientY: 0, pointerId: 1 })
    fireEvent.change(screen.getByLabelText('크기'), { target: { value: '1.5' } })
    const last = onChange.mock.calls.at(-1)![0] as PlacedItem[]
    expect(last[1].scale).toBe(1.5)
    expect(last[0].scale).toBe(1)
  })

  it('readOnly_hasNoDragHandlers', () => {
    const onChange = vi.fn()
    render(<MannequinCanvas items={items} onChange={onChange} />)
    const canvas = screen.getByTestId('canvas')
    mockRect(canvas)
    fireEvent.pointerDown(screen.getByTestId('item-TOP'), { clientX: 200, clientY: 140, pointerId: 1 })
    fireEvent.pointerMove(canvas, { clientX: 250, clientY: 200, pointerId: 1 })
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.queryByLabelText('크기')).toBeNull()
  })
})
