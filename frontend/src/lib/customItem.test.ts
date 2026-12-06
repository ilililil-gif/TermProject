import { describe, expect, it } from 'vitest'
import { buildCustomItem, musinsaSearchUrl } from './customItem'

const ok = { title: ' 검정 후드 ', price: '39,900원', imageUrl: 'https://shopping-phinf.pstatic.net/a.jpg', linkUrl: '' }

describe('buildCustomItem', () => {
  it('validInput_buildsItem_withCleanedValues', () => {
    const r = buildCustomItem('TOP', ok)
    expect(r).toMatchObject({ item: { category: 'TOP', title: '검정 후드', price: 39900, linkUrl: null, source: 'custom', preCut: false } })
  })

  it('emptyPrice_isNull', () => {
    expect(buildCustomItem('TOP', { ...ok, price: '' })).toMatchObject({ item: { price: null } })
  })

  it('nonHttpsImage_isRefused', () => {
    expect(buildCustomItem('TOP', { ...ok, imageUrl: 'http://x.com/a.jpg' })).toHaveProperty('error')
    expect(buildCustomItem('TOP', { ...ok, imageUrl: 'javascript:alert(1)' })).toHaveProperty('error')
  })

  it('nonHttpsLink_isRefused_butBlankLinkIsAllowed', () => {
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

describe('buildCustomItem: blank name', () => {
  it('blankTitle_getsCategoryName', () => {
    expect(buildCustomItem('SHOES', { ...ok, title: '  ' })).toMatchObject({ item: { title: '신발 상품' } })
  })
})

describe('musinsaSearchUrl', () => {
  it('encodesTheWord', () => {
    expect(musinsaSearchUrl('네이비 후드', 'TOP')).toBe(
      'https://www.musinsa.com/search/goods?keyword=%EB%84%A4%EC%9D%B4%EB%B9%84%20%ED%9B%84%EB%93%9C',
    )
  })

  it('emptyQuery_usesCategoryWord', () => {
    expect(musinsaSearchUrl('  ', 'SHOES')).toContain(encodeURIComponent('신발'))
  })
})
