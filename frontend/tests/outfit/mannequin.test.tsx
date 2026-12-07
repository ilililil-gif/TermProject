import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MannequinCanvas, OutfitInfo, type PlacedItem } from '../../src/outfit/mannequin'

describe('MannequinCanvas', () => {
  const demo: PlacedItem[] = [
    { category: 'TOP', imageUrl: '/demo/top-1.png', x: 0.5, y: 0.3, scale: 1 },
    { category: 'BOTTOM', imageUrl: '/demo/bottom-1.png', x: 0.5, y: 0.6, scale: 1 },
    { category: 'SHOES', imageUrl: '/demo/shoes-1.png', x: 0.5, y: 0.9, scale: 1 },
  ]

  describe('MannequinCanvas', () => {
    it('exampleClothes_areWornOnTheMannequin', () => {
      render(<MannequinCanvas items={demo} />)
      expect(screen.getByAltText('마네킹')).toBeInTheDocument()
      expect(screen.getAllByTestId(/^item-/)).toHaveLength(3)
    })

    it('layersBottomShoesTop', () => {
      render(<MannequinCanvas items={demo} />)
      const z = (id: string) => Number(screen.getByTestId(id).style.zIndex)
      expect(z('item-BOTTOM')).toBeLessThan(z('item-SHOES'))
      expect(z('item-SHOES')).toBeLessThan(z('item-TOP'))
    })

    it('shopPhotos_areNotLaidOverTheMannequin', () => {
      render(
        <MannequinCanvas
          items={[{ category: 'TOP', imageUrl: 'https://image.msscdn.net/a.jpg', x: 0.5, y: 0.3, scale: 1 }, demo[1]]}
        />,
      )
      expect(screen.getAllByTestId(/^item-/)).toHaveLength(1)
      expect(screen.getByTestId('item-BOTTOM')).toBeInTheDocument()
    })

    it('hasNoDragOrSizeControls', () => {
      render(<MannequinCanvas items={demo} />)
      expect(screen.queryByLabelText('크기')).toBeNull()
    })
  })
})

describe('OutfitInfo', () => {

  describe('OutfitInfo', () => {
    it('listsEachItemWithItsLinkAndPrice_inTopBottomShoesOrder_withTotal', () => {
      render(
        <OutfitInfo
          items={[
            { category: 'SHOES', title: '로퍼', imageUrl: 'https://i.example/s.jpg', price: 70000, linkUrl: 'https://shop.example/s' },
            { category: 'TOP', title: '맨투맨', imageUrl: 'https://i.example/t.jpg', price: 68600, linkUrl: 'https://www.musinsa.com/products/7345526' },
          ]}
        />,
      )
      expect(screen.getByRole('heading', { name: '코디 정보' })).toBeInTheDocument()
      const rows = screen.getAllByRole('listitem')
      expect(rows[0]).toHaveTextContent('상의')
      expect(rows[1]).toHaveTextContent('신발')
      const links = screen.getAllByRole('link', { name: '상품 보기' })
      expect(links[0]).toHaveAttribute('href', 'https://www.musinsa.com/products/7345526')
      expect(links[0]).toHaveAttribute('target', '_blank')
      expect(links[0]).toHaveAttribute('rel', expect.stringContaining('noopener'))
      expect(screen.getByText('138,600원')).toBeInTheDocument()
    })

    it('itemWithoutLinkOrPrice_saysSo_andNoTotal', () => {
      render(<OutfitInfo items={[{ category: 'BOTTOM', title: '청바지', imageUrl: 'https://i.example/b.jpg', linkUrl: null, price: null }]} />)
      expect(screen.getByText('링크 없음')).toBeInTheDocument()
      expect(screen.queryByText(/합계/)).toBeNull()
    })

    it('noItems_rendersNothing', () => {
      const { container } = render(<OutfitInfo items={[]} />)
      expect(container).toBeEmptyDOMElement()
    })

    it('showsTheClothesOwnPhoto', () => {
      render(<OutfitInfo items={[{ category: 'TOP', title: '맨투맨', imageUrl: 'https://i.example/t.jpg' }]} />)
      expect(screen.getByAltText('맨투맨')).toHaveAttribute('src', 'https://i.example/t.jpg')
    })

    it('removeButton_onlyWhenAskedFor_andReportsTheCategory', async () => {
      const items = [{ category: 'TOP' as const, title: '맨투맨', imageUrl: 'https://i.example/t.jpg' }]
      const first = render(<OutfitInfo items={items} />)
      expect(screen.queryByRole('button', { name: '상의 빼기' })).toBeNull()
      first.unmount()
      const removed: string[] = []
      render(<OutfitInfo items={items} onRemove={(c) => removed.push(c)} />)
      await userEvent.click(screen.getByRole('button', { name: '상의 빼기' }))
      expect(removed).toEqual(['TOP'])
    })
  })
})
