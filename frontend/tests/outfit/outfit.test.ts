import { describe, expect, it } from 'vitest'
import { addItemsOfCopy, loadCustomItems, rememberCustomItem, hideExampleItem, loadHiddenItemIds, buildCustomItem, musinsaProductLink, musinsaSearchUrl, defaultPlacement, madeOn } from '../../src/outfit/outfit'

describe('customItem', () => {
  it('addedItemsAndHiddenExamples_belongToTheAccountThatMadeThem', () => {
    localStorage.clear()
    const mine = { id: 'custom:1', category: 'TOP' as const, title: '셔츠', imageUrl: 'https://a.pstatic.net/s.jpg', linkUrl: null, price: null, source: 'custom' as const }
    rememberCustomItem(1, mine)
    hideExampleItem(1, 'example:7')
    expect(loadCustomItems(1)).toEqual([mine])
    expect(loadHiddenItemIds(1)).toEqual(['example:7'])
    expect(loadCustomItems(2)).toEqual([])
    expect(loadHiddenItemIds(2)).toEqual([])
    localStorage.clear()
  })

  it('copyingAnOutfit_addsOnlyThePiecesTheAccountDoesNotHave', () => {
    localStorage.clear()
    const piece = (title: string, imageUrl: string) => ({ category: 'TOP' as const, title, imageUrl, linkUrl: null, price: 1000, x: 0, y: 0, scale: 1 })
    rememberCustomItem(1, { id: 'custom:1', category: 'TOP', title: '내 셔츠', imageUrl: 'https://a.pstatic.net/mine.jpg', linkUrl: null, price: null, source: 'custom' })
    addItemsOfCopy(1, [
      piece('같은 셔츠', 'https://a.pstatic.net/mine.jpg'),
      piece('새 셔츠', 'https://a.pstatic.net/new.jpg'),
      piece('예시 상품', '/demo/top.png'),
    ])
    expect(loadCustomItems(1).map((i) => i.title)).toEqual(['새 셔츠', '내 셔츠'])
    expect(loadCustomItems(2)).toEqual([])
    localStorage.clear()
  })

  it('loadCustomItems_skipsMalformedEntries', () => {
    const good = { id: 'custom:1', category: 'TOP', title: '셔츠', imageUrl: 'https://a.example/s.jpg', linkUrl: null, price: null, source: 'custom' }
    localStorage.setItem('customItems:1', JSON.stringify([good, { source: 'custom' }, { ...good, category: 'HAT' }, { ...good, imageUrl: 'javascript:x' }, null]))
    expect(loadCustomItems(1)).toEqual([good])
    localStorage.clear()
  })

  const ok = { title: ' 검정 후드 ', price: '39,900원', imageUrl: 'https://shopping-phinf.pstatic.net/a.jpg', linkUrl: 'https://shop.example/p/0' }

  describe('buildCustomItem', () => {
    it('validInput_buildsItem_withCleanedValues', () => {
      const r = buildCustomItem('TOP', ok)
      expect(r).toMatchObject({ item: { category: 'TOP', title: '검정 후드', price: 39900, linkUrl: 'https://shop.example/p/0', source: 'custom' } })
    })

    it('imageFromAnotherHost_isRejected_likeTheServerDoes', () => {
      expect(buildCustomItem('TOP', { ...ok, imageUrl: 'https://other.example/a.jpg' })).toHaveProperty('error')
      expect(buildCustomItem('TOP', { ...ok, imageUrl: 'https://evilpstatic.net/a.jpg' })).toHaveProperty('error')
    })

    it('namePriceAndLink_areRequired', () => {
      expect(buildCustomItem('TOP', { ...ok, title: '  ' })).toEqual({ error: '상품명을 입력해 주세요' })
      expect(buildCustomItem('TOP', { ...ok, price: '' })).toEqual({ error: '가격을 입력해 주세요' })
      expect(buildCustomItem('TOP', { ...ok, linkUrl: '' })).toEqual({ error: '상품 링크를 입력해 주세요' })
    })

    it('nonHttpsImage_isRefused', () => {
      expect(buildCustomItem('TOP', { ...ok, imageUrl: 'http://x.com/a.jpg' })).toHaveProperty('error')
      expect(buildCustomItem('TOP', { ...ok, imageUrl: 'javascript:alert(1)' })).toHaveProperty('error')
    })

    it('nonHttpsLink_isRefused', () => {
      expect(buildCustomItem('TOP', { ...ok, linkUrl: 'http://shop.com' })).toHaveProperty('error')
      expect(buildCustomItem('TOP', { ...ok, linkUrl: 'https://shop.com/p/1' })).toMatchObject({
        item: { linkUrl: 'https://shop.com/p/1' },
      })
    })

    it('badPriceOrTitle_isRefused', () => {
      expect(buildCustomItem('TOP', { ...ok, price: '-5' })).toHaveProperty('error')
      expect(buildCustomItem('TOP', { ...ok, price: '1.5' })).toHaveProperty('error')
      expect(buildCustomItem('TOP', { ...ok, title: 'a'.repeat(201) })).toHaveProperty('error')
    })
  })

  describe('musinsaSearchUrl', () => {
    it('searchesTheCategoryWord', () => {
      expect(musinsaSearchUrl('SHOES')).toBe(
        `https://www.musinsa.com/search/goods?keyword=${encodeURIComponent('신발')}`,
      )
    })
  })

  describe('musinsa product link', () => {
    const picture = 'https://image.msscdn.net/thumbnails/images/goods_img/20260916/7345526/7345526_17943658093331_big.jpg?w=1200'

    it('worksOutTheProductPage_fromAMusinsaPictureAddress', () => {
      expect(musinsaProductLink(picture)).toBe('https://www.musinsa.com/products/7345526')
    })

    it('givesNothing_forOtherAddresses', () => {
      // the other kind of Musinsa picture address
      expect(
        musinsaProductLink('https://image.msscdn.net/thumbnails/images/prd_img/20240722/4265105/detail_4265105_17781320812423_big.jpg?w=1200'),
      ).toBe('https://www.musinsa.com/products/4265105')
      expect(musinsaProductLink('https://shopping-phinf.pstatic.net/a.jpg')).toBeNull()
      expect(musinsaProductLink('https://image.msscdn.net/static/assets/bi/common/footer_navigation_musinsa.png')).toBeNull()
      expect(musinsaProductLink('https://evil.example/image.msscdn.net/goods_img/20260916/7345526/a.jpg')).toBeNull()
    })

    it('fillsTheLink_onlyWhenNoneWasTyped', () => {
      const auto = buildCustomItem('TOP', { ...ok, imageUrl: picture, linkUrl: '' })
      expect('item' in auto && auto.item.linkUrl).toBe('https://www.musinsa.com/products/7345526')
      const typed = buildCustomItem('TOP', { ...ok, imageUrl: picture, linkUrl: 'https://shop.example/p/1' })
      expect('item' in typed && typed.item.linkUrl).toBe('https://shop.example/p/1')
    })
  })
})

describe('outfitItems', () => {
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
  })
})

describe('madeOn', () => {
  it('madeOn_formatsTheLocalDay_withZeroPadding', () => {
    // built from local parts, so the expected day is the same in any time zone
    expect(madeOn(new Date(2026, 0, 5, 9, 30).toISOString())).toBe('2026.01.05')
    expect(madeOn(new Date(2026, 11, 31, 23, 59).toISOString())).toBe('2026.12.31')
  })

  it('madeOn_notADate_isEmpty', () => {
    expect(madeOn('')).toBe('')
    expect(madeOn('yesterday')).toBe('')
  })
})
