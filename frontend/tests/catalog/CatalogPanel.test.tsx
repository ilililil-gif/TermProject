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
  // "전체" asks once per kind, so every call needs an answer of its own.
  const fn = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
    // the cut-out answers with the same address, so the other tests see the picture they typed
    if (String(url).endsWith('/api/ai/cutout')) {
      return new Response(JSON.stringify({ imageUrl: JSON.parse(String(init?.body)).imageUrl }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  })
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
    render(<CatalogPanel owner={1} onPick={() => {}} />)
    await userEvent.click(screen.getByRole('tab', { name: '하의' }))
    await waitFor(() => {
      const urls = fn.mock.calls.map((c) => c[0] as string)
      expect(urls).toContain('/api/catalog/items?category=BOTTOM')
    })
    expect(screen.queryByLabelText('검색어')).toBeNull()
  })

  it('emptyResult_showsEmptyMessage_notError', async () => {
    mockItems(200, [])
    render(<CatalogPanel owner={1} onPick={() => {}} />)
    expect(await screen.findByText('상품이 없습니다')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('loadError_showsServerMessage', async () => {
    mockItems(500, { code: 'INTERNAL', message: '상품을 불러오지 못했습니다' })
    render(<CatalogPanel owner={1} onPick={() => {}} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('상품을 불러오지 못했습니다')
  })

  it('pick_callsOnPickWithTheItem', async () => {
    mockItems(200, [item])
    const onPick = vi.fn()
    render(<CatalogPanel owner={1} onPick={onPick} />)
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
    render(<CatalogPanel owner={1} onPick={() => {}} />)
    await userEvent.click(screen.getByRole('tab', { name: '상의' }))
    const link = screen.getByRole('link', { name: '무신사에서 찾기' })
    expect(link).toHaveAttribute('href', expect.stringContaining('www.musinsa.com/search'))
    expect(link).toHaveAttribute('href', expect.stringContaining(encodeURIComponent('상의')))
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
  })

  it('manualAdd_callsOnPickWithCustomItem', async () => {
    mockItems(200, [])
    const onPick = vi.fn()
    render(<CatalogPanel owner={1} onPick={onPick} />)
    await userEvent.click(screen.getByText('이미지 주소로 상품 추가'))
    await userEvent.type(screen.getByLabelText(/^상품명/), '검정 후드')
    await userEvent.type(screen.getByLabelText('가격'), '39900')
    await userEvent.type(screen.getByLabelText('이미지 주소'), 'https://shopping-phinf.pstatic.net/a.jpg')
    await userEvent.type(screen.getByLabelText('상품 링크'), 'https://shop.example/p/1')
    await userEvent.click(screen.getByRole('button', { name: '상의에 추가' }))
    await waitFor(() => expect(onPick).toHaveBeenCalled())
    expect(onPick.mock.calls[0][0]).toMatchObject({ title: '검정 후드', price: 39900, source: 'custom', category: 'TOP' })
      })

  it('manualAdd_badImage_showsError_andDoesNotPick', async () => {
    mockItems(200, [])
    const onPick = vi.fn()
    render(<CatalogPanel owner={1} onPick={onPick} />)
    await userEvent.click(screen.getByText('이미지 주소로 상품 추가'))
    await userEvent.type(screen.getByLabelText(/^상품명/), '검정 후드')
    await userEvent.type(screen.getByLabelText('이미지 주소'), 'http://x.com/a.jpg')
    await userEvent.click(screen.getByRole('button', { name: '상의에 추가' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('https://')
    expect(onPick).not.toHaveBeenCalled()
  })
})

describe('CatalogPanel: what has to be filled in', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('onlyImageAddress_asksForTheName', async () => {
    mockItems(200, [])
    const onPick = vi.fn()
    render(<CatalogPanel owner={1} onPick={onPick} />)
    await userEvent.click(screen.getByText('이미지 주소로 상품 추가'))
    await userEvent.type(screen.getByLabelText('이미지 주소'), 'https://shopping-phinf.pstatic.net/a.jpg')
    await userEvent.click(screen.getByRole('button', { name: '상의에 추가' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('상품명을 입력해 주세요')
    expect(onPick).not.toHaveBeenCalled()
  })

  it('musinsaPicture_needsNoLinkField', async () => {
    mockItems(200, [])
    const onPick = vi.fn()
    render(<CatalogPanel owner={1} onPick={onPick} />)
    await userEvent.click(screen.getByText('이미지 주소로 상품 추가'))
    await userEvent.type(screen.getByLabelText('이미지 주소'), 'https://image.msscdn.net/thumbnails/images/goods_img/20260101/7345526/a_500.jpg')
    expect(screen.queryByLabelText('상품 링크')).toBeNull()
    await userEvent.type(screen.getByLabelText('상품명'), '후드')
    await userEvent.type(screen.getByLabelText('가격'), '1000')
    await userEvent.click(screen.getByRole('button', { name: '상의에 추가' }))
    expect(onPick.mock.calls[0][0]).toMatchObject({ linkUrl: 'https://www.musinsa.com/products/7345526' })
  })
})

describe('CatalogPanel: cutting the garment out of a photo', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => vi.unstubAllGlobals())

  const photo = 'https://image.msscdn.net/thumbnails/images/goods_img/20260101/7345526/a_500.jpg'

  function mockCutout(status: number, body: unknown) {
    const fn = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).endsWith('/api/ai/cutout')) {
        return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
      }
      return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } })
    })
    vi.stubGlobal('fetch', fn)
    return fn
  }

  async function fill() {
    await userEvent.click(screen.getByText('이미지 주소로 상품 추가'))
    await userEvent.type(screen.getByLabelText('이미지 주소'), photo)
    await userEvent.type(screen.getByLabelText('상품명'), '후드')
    await userEvent.type(screen.getByLabelText('가격'), '1000')
  }
  const add = () => userEvent.click(screen.getByRole('button', { name: '상의에 추가' }))

  it('adding_cutsTheKindOfTheTab_andTheItemUsesTheCutPicture', async () => {
    const fn = mockCutout(200, { imageUrl: '/api/cutouts/12' })
    const onPick = vi.fn()
    render(<CatalogPanel owner={1} onPick={onPick} />)
    await fill()
    await add()
    await waitFor(() => expect(onPick).toHaveBeenCalled())
    const call = fn.mock.calls.find((c) => String(c[0]).endsWith('/api/ai/cutout'))!
    expect(JSON.parse(String(call[1].body))).toEqual({ imageUrl: photo, category: 'TOP' })
    // the picture is the cut-out, the product link still comes from the original Musinsa address
    expect(onPick.mock.calls[0][0]).toMatchObject({ imageUrl: '/api/cutouts/12', linkUrl: 'https://www.musinsa.com/products/7345526' })
    // it survives a reload of the list of added items
    expect(Object.values({ ...localStorage }).join()).toContain('/api/cutouts/12')
  })

  it('adding_unchecked_usesThePhotoAsItIs_andAsksNoAi', async () => {
    const fn = mockCutout(200, { imageUrl: '/api/cutouts/12' })
    const onPick = vi.fn()
    render(<CatalogPanel owner={1} onPick={onPick} />)
    await fill()
    await userEvent.click(screen.getByRole('checkbox', { name: /누끼 따기/ }))
    await add()
    expect(onPick.mock.calls[0][0]).toMatchObject({ imageUrl: photo })
    expect(fn.mock.calls.some((c) => String(c[0]).endsWith('/api/ai/cutout'))).toBe(false)
  })

  it('adding_failedCut_showsTheMessage_andAddsNothing', async () => {
    mockCutout(429, { code: 'QUOTA', message: '오늘의 AI 체형 피팅 횟수(5회)를 모두 사용했습니다.' })
    const onPick = vi.fn()
    render(<CatalogPanel owner={1} onPick={onPick} />)
    await fill()
    await add()
    expect(await screen.findByRole('alert')).toHaveTextContent('모두 사용했습니다')
    expect(onPick).not.toHaveBeenCalled()
  })
})

/** Fills in everything for one product and adds it. */
async function addProduct() {
  await userEvent.type(screen.getByLabelText('이미지 주소'), 'https://shopping-phinf.pstatic.net/a.jpg')
  await userEvent.type(screen.getByLabelText('상품명'), '상의 상품')
  await userEvent.type(screen.getByLabelText('가격'), '1000')
  await userEvent.type(screen.getByLabelText('상품 링크'), 'https://shop.example/p/1')
  await userEvent.click(screen.getByRole('button', { name: '상의에 추가' }))
}

describe('CatalogPanel: added items are listed', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('addedItem_appearsInTheList_andSurvivesAReload', async () => {
    mockItems(200, [])
    const first = render(<CatalogPanel owner={1} onPick={() => {}} />)
    await userEvent.click(screen.getByText('이미지 주소로 상품 추가'))
    await addProduct()
    expect(await screen.findByRole('button', { name: '상의 상품 선택' })).toBeInTheDocument()
    first.unmount()

    mockItems(200, [])
    render(<CatalogPanel owner={1} onPick={() => {}} />)
    expect(await screen.findByRole('button', { name: '상의 상품 선택' })).toBeInTheDocument()
    // only in its own category
    await userEvent.click(screen.getByRole('tab', { name: '하의' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: '상의 상품 선택' })).toBeNull())
  })

  it('sameImageAddedTwice_isListedOnce', async () => {
    mockItems(200, [])
    render(<CatalogPanel owner={1} onPick={() => {}} />)
    await userEvent.click(screen.getByText('이미지 주소로 상품 추가'))
    for (let i = 0; i < 2; i++) {
      await addProduct()
      await waitFor(() => expect(screen.getByRole('button', { name: '상의에 추가' })).toBeEnabled())
    }
    expect(screen.getAllByRole('button', { name: '상의 상품 선택' })).toHaveLength(1)
  })

  it('addedItem_canBeDeleted_andStaysGoneAfterAReload', async () => {
    mockItems(200, [item])
    const onPick = vi.fn()
    const first = render(<CatalogPanel owner={1} onPick={onPick} />)
    await screen.findByRole('button', { name: '흰 티셔츠 선택' })
    await userEvent.click(screen.getByText('이미지 주소로 상품 추가'))
    await addProduct()
    onPick.mockClear()

    await userEvent.click(await screen.findByRole('button', { name: '상의 상품 삭제' }))
    expect(screen.queryByRole('button', { name: '상의 상품 선택' })).toBeNull()
    expect(screen.getByRole('button', { name: '흰 티셔츠 선택' })).toBeInTheDocument()
    expect(onPick).not.toHaveBeenCalled()
    first.unmount()

    mockItems(200, [item])
    render(<CatalogPanel owner={1} onPick={() => {}} />)
    await screen.findByRole('button', { name: '흰 티셔츠 선택' })
    expect(screen.queryByRole('button', { name: '상의 상품 선택' })).toBeNull()
  })

  it('exampleItem_canBeHiddenInThisBrowser_andShownAgain', async () => {
    mockItems(200, [item])
    const onPick = vi.fn()
    const first = render(<CatalogPanel owner={1} onPick={onPick} />)
    await userEvent.click(await screen.findByRole('button', { name: '흰 티셔츠 삭제' }))
    expect(screen.queryByRole('button', { name: '흰 티셔츠 선택' })).toBeNull()
    expect(onPick).not.toHaveBeenCalled()
    first.unmount()

    // still hidden after a reload
    mockItems(200, [item])
    render(<CatalogPanel owner={1} onPick={() => {}} />)
    await userEvent.click(await screen.findByRole('button', { name: '숨긴 디폴트 예시상품 1개 다시 보기' }))
    expect(screen.getByRole('button', { name: '흰 티셔츠 선택' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /다시 보기/ })).toBeNull()
  })
})

describe('CatalogPanel: all tab and empty tab', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('allTab_isOpenFirst_andAsksForEveryKind', async () => {
    const fn = mockItems(200, [item])
    render(<CatalogPanel owner={1} onPick={() => {}} />)
    expect(screen.getByRole('tab', { name: '전체' })).toHaveAttribute('aria-selected', 'true')
    await waitFor(() => expect(fn.mock.calls).toHaveLength(4))
  })
})

describe('CatalogPanel: free choice card', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('freeCard_isOnInAKindWithNothingPicked_andClearsIt', async () => {
    mockItems(200, [item])
    const onFree = vi.fn()
    render(<CatalogPanel owner={1} onPick={() => {}} picked={['TOP']} onFree={onFree} />)
    expect(screen.queryByRole('button', { name: /자유 복장/ })).toBeNull()
    await userEvent.click(screen.getByRole('tab', { name: '상의' }))
    const card = await screen.findByRole('button', { name: /자유 복장/ })
    expect(card).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(card)
    expect(onFree).toHaveBeenCalledWith('TOP')
    await userEvent.click(screen.getByRole('tab', { name: '하의' }))
    expect(await screen.findByRole('button', { name: /자유 복장/ })).toHaveAttribute('aria-pressed', 'true')
  })
})
