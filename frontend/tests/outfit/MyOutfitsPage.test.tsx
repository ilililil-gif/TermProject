import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { me, mockApi, outfit, renderApp } from '../testUtils'

describe('MyOutfitsPage', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllGlobals())

  it('myOutfits_fullPage_showsMoreButton_andAsksForMoreOutfits', async () => {
    const rows = Array.from({ length: 10 }, (_, n) => outfit({ id: n + 1, title: `코디${n + 1}`, status: 'DRAFT' }))
    const api = mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/mine': { status: 200, body: rows },
    })
    renderApp('/mine')
    await userEvent.click(await screen.findByRole('button', { name: '더 보기' }))
    await waitFor(() => expect(api.called('GET /api/outfits/mine')).toHaveLength(2))
  })

  it('myOutfits_fewOutfits_hasNoMoreButton', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/mine': { status: 200, body: [outfit({ id: 1, title: '초안A', status: 'DRAFT' })] },
    })
    renderApp('/mine')
    await screen.findByTestId('outfit-1')
    expect(screen.queryByRole('button', { name: '더 보기' })).toBeNull()
  })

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
    // a temporary save cannot be made public from here
    expect(draft.queryByRole('button', { name: '공개' })).toBeNull()
    expect(draft.getByRole('link', { name: '수정' })).toBeInTheDocument()
    expect(draft.getByRole('button', { name: '삭제' })).toBeInTheDocument()

    const published = within(screen.getByTestId('outfit-2'))
    expect(published.getByRole('button', { name: '비공개' })).toBeInTheDocument()
    expect(published.queryByRole('button', { name: '삭제' })).toBeNull()
    expect(published.queryByRole('link', { name: '수정' })).toBeNull()

    const hidden = within(screen.getByTestId('outfit-3'))
    expect(hidden.getByRole('button', { name: '공개' })).toBeInTheDocument()
    expect(hidden.queryByRole('link', { name: '수정' })).toBeNull()

    expect(hidden.getByRole('button', { name: '삭제' })).toBeInTheDocument()

    const moderated = within(screen.getByTestId('outfit-4'))
    expect(moderated.queryByRole('button', { name: '공개' })).toBeNull()
    expect(moderated.getByRole('button', { name: '삭제' })).toBeInTheDocument()
    expect(moderated.getByText('관리자가 숨김')).toBeInTheDocument()
  })

  it('myOutfits_copiedDraft_hasNoPublishOrEditButton', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/mine': { status: 200, body: [outfit({ id: 1, title: '(복사) 남의 코디', copied: true })] },
    })
    renderApp('/mine')
    const card = within(await screen.findByTestId('outfit-1'))
    expect(card.getByText('복사')).toBeInTheDocument()
    expect(card.queryByText('임시저장')).toBeNull()
    expect(card.queryByRole('button', { name: '공개' })).not.toBeInTheDocument()
    expect(card.queryByRole('link', { name: '수정' })).toBeNull()
    expect(card.getByRole('button', { name: '삭제' })).toBeInTheDocument()
  })

  it('myOutfits_hasNoSecondCreateButton', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/mine': { status: 200, body: [] },
    })
    renderApp('/mine')
    const page = within(await screen.findByTestId('page-mine'))
    expect(page.queryByRole('link', { name: '코디 만들기' })).toBeNull()
    // the only one is in the name menu, closed until the name is pressed
    expect(screen.queryByRole('link', { name: '코디 만들기' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: '멋쟁이' }))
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
    await userEvent.click(await screen.findByRole('button', { name: '공개' }))
    await waitFor(() => expect(api.called('POST /api/outfits/3/unhide')).toHaveLength(1))
    expect(await screen.findByRole('button', { name: '비공개' })).toBeInTheDocument()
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
    renderApp('/mine')
    await userEvent.click(await screen.findByRole('button', { name: '삭제' }))
    // the first press only asks
    expect(api.called('DELETE /api/outfits/1')).toHaveLength(0)
    await userEvent.click(screen.getByRole('button', { name: '삭제하기' }))
    await waitFor(() => expect(api.called('DELETE /api/outfits/1')).toHaveLength(1))
    await waitFor(() => expect(screen.queryByTestId('outfit-1')).toBeNull())
  })

  it('myOutfits_deleteCancelled_doesNotCallApi', async () => {
    const api = mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/mine': { status: 200, body: [outfit({ id: 1, title: '초안A' })] },
    })
    renderApp('/mine')
    await userEvent.click(await screen.findByRole('button', { name: '삭제' }))
    await userEvent.click(screen.getByRole('button', { name: '취소' }))
    expect(screen.getByRole('button', { name: '삭제' })).toBeInTheDocument()
    expect(api.called('DELETE /api/outfits/1')).toHaveLength(0)
  })

  it('myOutfits_areSplitIntoFourBoxes', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/mine': {
        status: 200,
        body: [
          outfit({ id: 1, status: 'DRAFT' }),
          outfit({ id: 2, status: 'DRAFT', copied: true }),
          outfit({ id: 3, status: 'HIDDEN' }),
        ],
      },
    })
    renderApp('/mine')
    await screen.findByTestId('outfit-1')
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      '공개 0',
      '임시저장 1',
      '복사 1',
      '비공개 1',
    ])
    const box = (name: string) => within(screen.getByRole('region', { name }))
    expect(box('임시저장 1').getByTestId('outfit-1')).toBeInTheDocument()
    expect(box('복사 1').getByTestId('outfit-2')).toBeInTheDocument()
    expect(box('비공개 1').getByTestId('outfit-3')).toBeInTheDocument()
  })

  it('myOutfits_publishConflict_showsServerMessage', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/mine': { status: 200, body: [outfit({ id: 1, title: '비공개A', status: 'HIDDEN' })] },
      'POST /api/outfits/1/unhide': { status: 409, body: { code: 'INVALID_STATE', message: '옷이 없는 코디는 공개할 수 없습니다' } },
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
    expect(screen.getByRole('link', { name: '코디 만들러 가기' })).toHaveAttribute('href', '/editor')
  })

  it('myOutfits_showWhenEachWasMade', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/mine': {
        status: 200,
        body: [
          outfit({ id: 1, createdAt: new Date(2026, 11, 5, 12).toISOString() }),
          outfit({ id: 2, createdAt: new Date(2026, 10, 30, 12).toISOString() }),
        ],
      },
    })
    renderApp('/mine')
    expect(within(await screen.findByTestId('outfit-1')).getByText('2026.12.05')).toBeInTheDocument()
    expect(within(screen.getByTestId('outfit-2')).getByText('2026.11.30')).toBeInTheDocument()
  })
})
