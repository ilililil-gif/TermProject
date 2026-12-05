import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { me, mockApi, outfit, renderApp, serverItem } from '../testUtils'

vi.mock('../lib/cutout', () => ({ getCutout: async (i: { imageUrl: string }) => ({ url: 'cut:' + i.imageUrl, removed: true }) }))

describe('OutfitViewPage', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllGlobals())

  it('view_rendersItemsOnCanvasWithProductLinks', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/5': {
        status: 200,
        body: outfit({ id: 5, title: '봄 코디', status: 'PUBLISHED', ownerId: 2, ownerName: 'user2', items: [serverItem('TOP'), serverItem('SHOES')] }),
      },
    })
    renderApp('/outfits/5')
    expect(await screen.findByText('봄 코디')).toBeInTheDocument()
    expect(await screen.findByTestId('item-TOP')).toHaveAttribute('src', 'cut:https://shop.pstatic.net/TOP.jpg')
    expect(screen.getByTestId('item-SHOES')).toBeInTheDocument()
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
})
