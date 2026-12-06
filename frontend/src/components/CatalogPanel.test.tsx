import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CatalogPanel from './CatalogPanel'
import type { CatalogItem } from '../api/types'

const getCutout = vi.fn()
vi.mock('../lib/cutout', () => ({ getCutout: (...a: unknown[]) => getCutout(...a) }))

const item: CatalogItem = {
  id: 'n1',
  category: 'TOP',
  title: '흰 티셔츠',
  imageUrl: 'https://shop.pstatic.net/t.jpg',
  linkUrl: 'https://shop.example/t',
  price: 19000,
  preCut: false,
  source: 'naver',
}

function mockSearch(status: number, body: unknown) {
  const fn = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
  )
  vi.stubGlobal('fetch', fn)
  return fn
}

describe('CatalogPanel', () => {
  beforeEach(() => {
    localStorage.clear()
    getCutout.mockReset()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('tabs_searchWithCategory', async () => {
    const fn = mockSearch(200, [item])
    render(<CatalogPanel onPick={() => {}} />)
    await userEvent.click(screen.getByRole('tab', { name: '하의' }))
    await userEvent.type(screen.getByLabelText('검색어'), '청바지')
    await userEvent.click(screen.getByRole('button', { name: '검색' }))
    await waitFor(() => {
      const urls = fn.mock.calls.map((c) => c[0] as string)
      expect(urls).toContain('/api/catalog/search?category=BOTTOM&query=%EC%B2%AD%EB%B0%94%EC%A7%80')
    })
  })

  it('emptyResult_showsEmptyMessage_notError', async () => {
    mockSearch(200, [])
    render(<CatalogPanel onPick={() => {}} />)
    expect(await screen.findByText('검색 결과가 없습니다')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('searchError_showsServerMessage', async () => {
    mockSearch(502, { code: 'UPSTREAM_ERROR', message: '상품 검색에 실패했습니다' })
    render(<CatalogPanel onPick={() => {}} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('상품 검색에 실패했습니다')
  })

  it('pick_callsOnPickWithCutoutUrl', async () => {
    mockSearch(200, [item])
    getCutout.mockResolvedValue({ url: 'blob:cut', removed: true })
    const onPick = vi.fn()
    render(<CatalogPanel onPick={onPick} />)
    await userEvent.click(await screen.findByRole('button', { name: '흰 티셔츠 선택' }))
    await waitFor(() => expect(onPick).toHaveBeenCalledWith(item, 'blob:cut'))
    expect(getCutout).toHaveBeenCalledWith({ imageUrl: item.imageUrl, preCut: false })
  })

  it('pick_showsLoadingWhileCutting', async () => {
    mockSearch(200, [item])
    let finish: (v: unknown) => void = () => {}
    getCutout.mockReturnValue(new Promise((r) => (finish = r)))
    const onPick = vi.fn()
    render(<CatalogPanel onPick={onPick} />)
    await userEvent.click(await screen.findByRole('button', { name: '흰 티셔츠 선택' }))
    expect(await screen.findByText('배경 제거 중…')).toBeInTheDocument()
    expect(onPick).not.toHaveBeenCalled()
    finish({ url: 'blob:x', removed: true })
    await waitFor(() => expect(onPick).toHaveBeenCalled())
    expect(screen.queryByText('배경 제거 중…')).toBeNull()
  })
})

describe('CatalogPanel: shop link and manual add', () => {
  beforeEach(() => {
    localStorage.clear()
    getCutout.mockReset()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('musinsaLink_opensSearchInNewTab', async () => {
    mockSearch(200, [])
    render(<CatalogPanel onPick={() => {}} />)
    await userEvent.type(screen.getByLabelText('검색어'), '청바지')
    const link = screen.getByRole('link', { name: '무신사에서 찾기' })
    expect(link).toHaveAttribute('href', expect.stringContaining('www.musinsa.com/search'))
    expect(link).toHaveAttribute('href', expect.stringContaining(encodeURIComponent('청바지')))
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
  })

  it('manualAdd_callsOnPickWithCustomItem', async () => {
    mockSearch(200, [])
    getCutout.mockResolvedValue({ url: 'blob:c', removed: true })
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
    expect(onPick.mock.calls[0][1]).toBe('blob:c')
  })

  it('manualAdd_badImage_showsError_andDoesNotPick', async () => {
    mockSearch(200, [])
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
    getCutout.mockReset()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('onlyImageAddress_addsItemWithAutoName', async () => {
    mockSearch(200, [])
    getCutout.mockResolvedValue({ url: 'blob:c', removed: false })
    const onPick = vi.fn()
    render(<CatalogPanel onPick={onPick} />)
    await userEvent.click(screen.getByText('이미지 주소로 상품 추가'))
    await userEvent.type(screen.getByLabelText('이미지 주소'), 'https://img.example/a.jpg')
    await userEvent.click(screen.getByRole('button', { name: '상의에 추가' }))
    await waitFor(() => expect(onPick).toHaveBeenCalled())
    expect(onPick.mock.calls[0][0]).toMatchObject({ title: '상의 상품', price: null, linkUrl: null, source: 'custom' })
  })
})
