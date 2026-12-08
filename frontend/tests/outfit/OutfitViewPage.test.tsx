import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { me, mockApi, outfit, renderApp, serverItem } from '../testUtils'

describe('OutfitViewPage', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllGlobals())

  it('view_listsEachClothesPhotoWithProductLink', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/5': {
        status: 200,
        body: outfit({ id: 5, title: '봄 코디', status: 'PUBLISHED', ownerId: 2, ownerName: 'user2', items: [serverItem('TOP'), serverItem('SHOES')] }),
      },
    })
    renderApp('/outfits/5')
    expect(await screen.findByText('봄 코디')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: '코디 정보' })).toBeInTheDocument()
    // no mannequin: the outfit is shown as its clothes' own photos
    expect(screen.queryByAltText('마네킹')).toBeNull()
    expect(screen.getAllByRole('img').some((img) => img.getAttribute('src') === 'https://shop.pstatic.net/TOP.jpg')).toBe(true)
    const link = screen.getAllByRole('link', { name: /상품/ })[0]
    expect(link).toHaveAttribute('href', 'https://shop.example/p')
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
  })

  it('view_hasAiPreviewButton_enabledWhenServerHasKey', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/ai/status': { status: 200, body: { enabled: true, dailyLimit: 5, remainingToday: 5 } },
      'GET /api/outfits/5': { status: 200, body: outfit({ id: 5, title: '봄 코디', status: 'PUBLISHED', ownerId: 2, items: [serverItem('TOP')] }) },
    })
    renderApp('/outfits/5')
    const button = await screen.findByRole('button', { name: 'AI 합성 미리보기' })
    await waitFor(() => expect(button).toBeEnabled())
  })

  it('view_notFound_showsServerMessage', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/404': { status: 404, body: { code: 'NOT_FOUND', message: '코디를 찾을 수 없습니다' } },
    })
    renderApp('/outfits/404')
    expect(await screen.findByRole('alert')).toHaveTextContent('코디를 찾을 수 없습니다')
  })

  it('view_showsWhenTheOutfitWasMade', async () => {
    const createdAt = new Date(2026, 11, 5, 12).toISOString()
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/5': { status: 200, body: outfit({ id: 5, title: '봄 코디', status: 'PUBLISHED', ownerId: 2, ownerName: 'user2', createdAt }) },
    })
    renderApp('/outfits/5')
    const made = await screen.findByText('만든 날 2026.12.05')
    expect(made).toHaveAttribute('datetime', createdAt)
  })

  it('view_ownPublishedOutfit_canChangeSeasonsAndStyles', async () => {
    const mine = outfit({ id: 10, status: 'PUBLISHED' })
    const api = mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/10': { status: 200, body: mine },
      'GET /api/ai/status': { status: 200, body: { enabled: false, dailyLimit: 5, remainingToday: 5 } },
      'PUT /api/outfits/10/tags': { status: 200, body: { ...mine, seasons: ['SUMMER'] } },
    })
    renderApp('/outfits/10')
    await userEvent.click(await screen.findByRole('button', { name: '성별·계절·스타일 변경' }))
    await userEvent.click(screen.getByRole('button', { name: /^계절/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: '여름' }))
    await userEvent.click(screen.getByRole('button', { name: '태그 저장' }))
    expect(await screen.findByRole('button', { name: '성별·계절·스타일 변경' })).toBeInTheDocument()
    expect(screen.getByText('여름')).toBeInTheDocument()
    expect(api.bodyOf('PUT /api/outfits/10/tags')).toEqual({ seasons: ['SUMMER'], styles: [], genders: [] })
  })

  it('view_emptyCategory_isShownAsFree', async () => {
    mockApi({ 'GET /api/outfits/10': { status: 200, body: outfit({ id: 10, status: 'PUBLISHED', items: [serverItem('BOTTOM'), serverItem('SHOES')] }) } })
    renderApp('/outfits/10', false)
    expect(await screen.findByText('자유')).toBeInTheDocument()
    expect(screen.getByText('아무 상의나 잘 어울려요')).toBeInTheDocument()
    expect(screen.queryByText('아무 하의나 잘 어울려요')).toBeNull()
  })
})
