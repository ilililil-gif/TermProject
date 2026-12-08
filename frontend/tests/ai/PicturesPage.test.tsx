import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { me, mockApi, renderApp } from '../testUtils'

const row = { id: 4, outfitId: 1, outfitTitle: '데님 코디', bodyName: '엄마', createdAt: new Date(2026, 11, 8, 12).toISOString() }

describe('PicturesPage', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllGlobals())

  const routes = {
    'GET /api/auth/me': { status: 200, body: me },
    'GET /api/ai/pictures': { status: 200, body: [row] },
    'GET /api/ai/pictures/4': { status: 200, body: { mimeType: 'image/png', imageBase64: 'AAEC' } },
    'DELETE /api/ai/pictures/4': { status: 204 },
  }

  it('pictures_areShownWithTheirOutfit_andCanBeDownloaded', async () => {
    mockApi(routes)
    renderApp('/pictures')
    const img = await screen.findByAltText('데님 코디 착용 사진')
    expect(img).toHaveAttribute('src', 'data:image/png;base64,AAEC')
    const card = within(screen.getByTestId('picture-4'))
    expect(card.getByText('데님 코디')).toBeInTheDocument()
    expect(card.getByText(/엄마 체형/)).toBeInTheDocument()
    expect(card.getByRole('link', { name: '내려받기' })).toHaveAttribute('download', '착용사진-4.png')
  })

  it('pictures_delete_asksFirst_thenRemovesTheCard', async () => {
    const api = mockApi(routes)
    renderApp('/pictures')
    await userEvent.click(await screen.findByRole('button', { name: '삭제' }))
    await userEvent.click(screen.getByRole('button', { name: '취소' }))
    expect(api.called('DELETE /api/ai/pictures/4')).toHaveLength(0)

    await userEvent.click(screen.getByRole('button', { name: '삭제' }))
    await userEvent.click(screen.getByRole('button', { name: '삭제하기' }))
    await waitFor(() => expect(screen.queryByTestId('picture-4')).toBeNull())
    expect(api.called('DELETE /api/ai/pictures/4')).toHaveLength(1)
    expect(screen.getByText(/아직 저장된 사진이 없습니다/)).toBeInTheDocument()
  })
})
