import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { me, mockApi, outfit, renderApp } from '../testUtils'

vi.mock('../lib/cutout', () => ({ getCutout: async (i: { imageUrl: string }) => ({ url: i.imageUrl, removed: false }) }))

describe('MyOutfitsPage', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllGlobals())

  it('myOutfits_showsActionsPerStatus', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/mine': {
        status: 200,
        body: [
          outfit({ id: 1, title: '초안A', status: 'DRAFT' }),
          outfit({ id: 2, title: '공개B', status: 'PUBLISHED' }),
          outfit({ id: 3, title: '숨김C', status: 'HIDDEN' }),
        ],
      },
    })
    renderApp('/mine')
    const draft = within(await screen.findByTestId('outfit-1'))
    expect(draft.getByRole('link', { name: '수정' })).toBeInTheDocument()
    expect(draft.getByRole('button', { name: '공개' })).toBeInTheDocument()
    expect(draft.getByRole('button', { name: '삭제' })).toBeInTheDocument()

    const published = within(screen.getByTestId('outfit-2'))
    expect(published.getByRole('button', { name: '숨김' })).toBeInTheDocument()
    expect(published.queryByRole('button', { name: '삭제' })).toBeNull()
    expect(published.queryByRole('link', { name: '수정' })).toBeNull()

    const hidden = within(screen.getByTestId('outfit-3'))
    expect(hidden.queryAllByRole('button')).toHaveLength(0)
    expect(hidden.queryByRole('link', { name: '수정' })).toBeNull()
  })

  it('myOutfits_deleteConfirm_callsApi', async () => {
    let list = [outfit({ id: 1, title: '초안A' })]
    const api = mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/mine': () => ({ status: 200, body: list }),
      'DELETE /api/outfits/1': () => {
        list = []
        return { status: 204 }
      },
    })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderApp('/mine')
    await userEvent.click(await screen.findByRole('button', { name: '삭제' }))
    await waitFor(() => expect(api.called('DELETE /api/outfits/1')).toHaveLength(1))
    await waitFor(() => expect(screen.queryByTestId('outfit-1')).toBeNull())
  })

  it('myOutfits_deleteCancelled_doesNotCallApi', async () => {
    const api = mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/mine': { status: 200, body: [outfit({ id: 1, title: '초안A' })] },
    })
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderApp('/mine')
    await userEvent.click(await screen.findByRole('button', { name: '삭제' }))
    expect(api.called('DELETE /api/outfits/1')).toHaveLength(0)
  })

  it('myOutfits_publishConflict_showsServerMessage', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/mine': { status: 200, body: [outfit({ id: 1, title: '초안A' })] },
      'POST /api/outfits/1/publish': { status: 409, body: { code: 'INVALID_STATE', message: '옷이 없는 코디는 공개할 수 없습니다' } },
    })
    renderApp('/mine')
    await userEvent.click(await screen.findByRole('button', { name: '공개' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('옷이 없는 코디는 공개할 수 없습니다')
  })

  it('myOutfits_empty_showsMessage', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/mine': { status: 200, body: [] },
    })
    renderApp('/mine')
    expect(await screen.findByText('아직 만든 코디가 없습니다')).toBeInTheDocument()
  })
})
