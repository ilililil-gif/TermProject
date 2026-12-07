import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { me, mockApi, outfit, renderApp } from '../testUtils'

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
          outfit({ id: 4, title: '관리자숨김D', status: 'HIDDEN', hiddenByAdmin: true }),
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
    expect(hidden.getByRole('button', { name: '다시 공개' })).toBeInTheDocument()
    expect(hidden.queryByRole('link', { name: '수정' })).toBeNull()

    expect(hidden.getByRole('button', { name: '삭제' })).toBeInTheDocument()

    const moderated = within(screen.getByTestId('outfit-4'))
    expect(moderated.queryByRole('button', { name: '다시 공개' })).toBeNull()
    expect(moderated.getByRole('button', { name: '삭제' })).toBeInTheDocument()
    expect(moderated.getByText('관리자가 숨김')).toBeInTheDocument()
  })

  it('myOutfits_hasNoSecondCreateButton', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/mine': { status: 200, body: [] },
    })
    renderApp('/mine')
    const page = within(await screen.findByTestId('page-mine'))
    expect(page.queryByRole('link', { name: '코디 만들기' })).toBeNull()
    expect(screen.getAllByRole('link', { name: '코디 만들기' })).toHaveLength(1)
  })

  it('myOutfits_unhide_callsApiAndShowsPublished', async () => {
    let list = [outfit({ id: 3, title: '숨김C', status: 'HIDDEN' })]
    const api = mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/mine': () => ({ status: 200, body: list }),
      'POST /api/outfits/3/unhide': () => {
        list = [outfit({ id: 3, title: '숨김C', status: 'PUBLISHED' })]
        return { status: 200, body: list[0] }
      },
    })
    renderApp('/mine')
    await userEvent.click(await screen.findByRole('button', { name: '다시 공개' }))
    await waitFor(() => expect(api.called('POST /api/outfits/3/unhide')).toHaveLength(1))
    expect(await screen.findByRole('button', { name: '숨김' })).toBeInTheDocument()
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
