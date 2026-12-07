import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import type { CatalogItem } from '../../src/api'

import userEvent from '@testing-library/user-event'
import CatalogPanel from '../../src/catalog/CatalogPanel'

const item: CatalogItem = {
  id: 'n1',
  category: 'TOP',
  title: '흰 티셔츠',
  imageUrl: 'https://shop.pstatic.net/t.jpg',
  linkUrl: 'https://shop.example/t',
  price: 19000,
  source: 'demo',
}

function mockItems(status: number, body: unknown) {
  const fn = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
  )
  vi.stubGlobal('fetch', fn)
  return fn
}

describe('CatalogPanel', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('tabs_loadItemsOfCategory', async () => {
    const fn = mockItems(200, [item])
    render(<CatalogPanel onPick={() => {}} />)
    await userEvent.click(screen.getByRole('tab', { name: '하의' }))
    await waitFor(() => {
      const urls = fn.mock.calls.map((c) => c[0] as string)
      expect(urls).toContain('/api/catalog/items?category=BOTTOM')
    })
    expect(screen.queryByLabelText('검색어')).toBeNull()
  })

  it('emptyResult_showsEmptyMessage_notError', async () => {
    mockItems(200, [])
    render(<CatalogPanel onPick={() => {}} />)
    expect(await screen.findByText('상품이 없습니다')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('loadError_showsServerMessage', async () => {
    mockItems(500, { code: 'INTERNAL', message: '상품을 불러오지 못했습니다' })
    render(<CatalogPanel onPick={() => {}} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('상품을 불러오지 못했습니다')
  })

  it('pick_callsOnPickWithTheItem', async () => {
    mockItems(200, [item])
    const onPick = vi.fn()
    render(<CatalogPanel onPick={onPick} />)
    await userEvent.click(await screen.findByRole('button', { name: '흰 티셔츠 선택' }))
    expect(onPick).toHaveBeenCalledWith(item)
  })
})

describe('CatalogPanel: shop link and manual add', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('musinsaLink_opensSearchInNewTab', async () => {
    mockItems(200, [])
    render(<CatalogPanel onPick={() => {}} />)
    const link = screen.getByRole('link', { name: '무신사에서 찾기' })
    expect(link).toHaveAttribute('href', expect.stringContaining('www.musinsa.com/search'))
    expect(link).toHaveAttribute('href', expect.stringContaining(encodeURIComponent('상의')))
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
  })

  it('manualAdd_callsOnPickWithCustomItem', async () => {
    mockItems(200, [])
    const onPick = vi.fn()
    render(<CatalogPanel onPick={onPick} />)
    await userEvent.click(screen.getByText('이미지 주소로 상품 추가'))
    await userEvent.click(screen.getByText('상품명, 가격, 링크 입력 (선택)'))
    await userEvent.type(screen.getByLabelText(/^상품명/), '검정 후드')
    await userEvent.type(screen.getByLabelText('가격'), '39900')
    await userEvent.type(screen.getByLabelText('이미지 주소'), 'https://shopping-phinf.pstatic.net/a.jpg')
    await userEvent.click(screen.getByRole('button', { name: '상의에 추가' }))
    await waitFor(() => expect(onPick).toHaveBeenCalled())
    expect(onPick.mock.calls[0][0]).toMatchObject({ title: '검정 후드', price: 39900, source: 'custom', category: 'TOP' })
      })

  it('manualAdd_badImage_showsError_andDoesNotPick', async () => {
    mockItems(200, [])
    const onPick = vi.fn()
    render(<CatalogPanel onPick={onPick} />)
    await userEvent.click(screen.getByText('이미지 주소로 상품 추가'))
    await userEvent.type(screen.getByLabelText(/^상품명/), '검정 후드')
    await userEvent.type(screen.getByLabelText('이미지 주소'), 'http://x.com/a.jpg')
    await userEvent.click(screen.getByRole('button', { name: '상의에 추가' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('https://')
    expect(onPick).not.toHaveBeenCalled()
  })
})

describe('CatalogPanel: image address only', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('onlyImageAddress_addsItemWithAutoName', async () => {
    mockItems(200, [])
    const onPick = vi.fn()
    render(<CatalogPanel onPick={onPick} />)
    await userEvent.click(screen.getByText('이미지 주소로 상품 추가'))
    await userEvent.type(screen.getByLabelText('이미지 주소'), 'https://img.example/a.jpg')
    await userEvent.click(screen.getByRole('button', { name: '상의에 추가' }))
    await waitFor(() => expect(onPick).toHaveBeenCalled())
    expect(onPick.mock.calls[0][0]).toMatchObject({ title: '상의 상품', price: null, linkUrl: null, source: 'custom' })
  })
})

describe('CatalogPanel: added items are listed', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('addedItem_appearsInTheList_andSurvivesAReload', async () => {
    mockItems(200, [])
    const first = render(<CatalogPanel onPick={() => {}} />)
    await userEvent.click(screen.getByText('이미지 주소로 상품 추가'))
    await userEvent.type(screen.getByLabelText('이미지 주소'), 'https://img.example/a.jpg')
    await userEvent.click(screen.getByRole('button', { name: '상의에 추가' }))
    expect(await screen.findByRole('button', { name: '상의 상품 선택' })).toBeInTheDocument()
    first.unmount()

    mockItems(200, [])
    render(<CatalogPanel onPick={() => {}} />)
    expect(await screen.findByRole('button', { name: '상의 상품 선택' })).toBeInTheDocument()
    // only in its own category
    await userEvent.click(screen.getByRole('tab', { name: '하의' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: '상의 상품 선택' })).toBeNull())
  })

  it('sameImageAddedTwice_isListedOnce', async () => {
    mockItems(200, [])
    render(<CatalogPanel onPick={() => {}} />)
    await userEvent.click(screen.getByText('이미지 주소로 상품 추가'))
    for (let i = 0; i < 2; i++) {
      await userEvent.type(screen.getByLabelText('이미지 주소'), 'https://img.example/a.jpg')
      await userEvent.click(screen.getByRole('button', { name: '상의에 추가' }))
      await waitFor(() => expect(screen.getByRole('button', { name: '상의에 추가' })).toBeEnabled())
    }
    expect(screen.getAllByRole('button', { name: '상의 상품 선택' })).toHaveLength(1)
  })

  it('addedItem_canBeDeleted_andStaysGoneAfterAReload', async () => {
    mockItems(200, [item])
    const onPick = vi.fn()
    const first = render(<CatalogPanel onPick={onPick} />)
    await screen.findByRole('button', { name: '흰 티셔츠 선택' })
    await userEvent.click(screen.getByText('이미지 주소로 상품 추가'))
    await userEvent.type(screen.getByLabelText('이미지 주소'), 'https://img.example/a.jpg')
    await userEvent.click(screen.getByRole('button', { name: '상의에 추가' }))
    onPick.mockClear()

    await userEvent.click(await screen.findByRole('button', { name: '상의 상품 삭제' }))
    expect(screen.queryByRole('button', { name: '상의 상품 선택' })).toBeNull()
    expect(screen.getByRole('button', { name: '흰 티셔츠 선택' })).toBeInTheDocument()
    expect(onPick).not.toHaveBeenCalled()
    first.unmount()

    mockItems(200, [item])
    render(<CatalogPanel onPick={() => {}} />)
    await screen.findByRole('button', { name: '흰 티셔츠 선택' })
    expect(screen.queryByRole('button', { name: '상의 상품 선택' })).toBeNull()
  })

  it('exampleItem_canBeHiddenInThisBrowser_andShownAgain', async () => {
    mockItems(200, [item])
    const onPick = vi.fn()
    const first = render(<CatalogPanel onPick={onPick} />)
    await userEvent.click(await screen.findByRole('button', { name: '흰 티셔츠 삭제' }))
    expect(screen.queryByRole('button', { name: '흰 티셔츠 선택' })).toBeNull()
    expect(onPick).not.toHaveBeenCalled()
    first.unmount()

    // still hidden after a reload
    mockItems(200, [item])
    render(<CatalogPanel onPick={() => {}} />)
    await userEvent.click(await screen.findByRole('button', { name: '숨긴 예시 상품 1개 다시 보기' }))
    expect(screen.getByRole('button', { name: '흰 티셔츠 선택' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /다시 보기/ })).toBeNull()
  })
})
