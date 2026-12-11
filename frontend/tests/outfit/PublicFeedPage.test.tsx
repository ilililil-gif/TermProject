import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { me, mockApi, outfit, renderApp, serverItem } from '../testUtils'

const others = outfit({ id: 10, title: '남의 코디', status: 'PUBLISHED', ownerId: 2, ownerName: 'user2', likeCount: 3 })

describe('PublicFeedPage', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllGlobals())

  it('feed_like_conflict_showsMessage', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/public': { status: 200, body: [others] },
      'POST /api/outfits/10/like': { status: 409, body: { code: 'DUPLICATE', message: '이미 좋아요를 누른 코디입니다' } },
    })
    renderApp('/outfits')
    await userEvent.click(await screen.findByRole('button', { name: '좋아요' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('이미 좋아요를 누른 코디입니다')
  })

  it('feed_like_success_updatesCount', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/public': { status: 200, body: [others] },
      'POST /api/outfits/10/like': { status: 201, body: { ...others, likeCount: 4, likedByMe: true } },
    })
    renderApp('/outfits')
    expect(await screen.findByText('♥ 3')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '좋아요' }))
    expect(await screen.findByText('♥ 4')).toBeInTheDocument()
  })

  it('feed_seasonFilter_showsOnlyThatSeason', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/public': {
        status: 200,
        body: [{ ...others, seasons: ['SUMMER'] }, { ...others, id: 11, title: '겨울 코디', seasons: ['WINTER'] }],
      },
    })
    renderApp('/outfits')
    await screen.findByText('겨울 코디')
    await userEvent.click(screen.getByRole('button', { name: /^계절/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: '겨울' }))
    expect(screen.queryByText('남의 코디')).toBeNull()
    expect(screen.getByText('겨울 코디')).toBeInTheDocument()
  })

  it('feed_admin_seesHiddenOutfitsBelow_andCanPublishThemAgain', async () => {
    const hidden = { ...others, id: 31, title: '숨긴 코디', status: 'HIDDEN' as const, hiddenByAdmin: true }
    const api = mockApi({
      'GET /api/auth/me': { status: 200, body: { ...me, role: 'ADMIN' } },
      'GET /api/outfits/public': { status: 200, body: [others] },
      'GET /api/outfits/hidden': { status: 200, body: [hidden] },
      'POST /api/outfits/31/unhide': { status: 200, body: { ...hidden, status: 'PUBLISHED', hiddenByAdmin: false } },
    })
    renderApp('/outfits')
    expect(await screen.findByRole('heading', { name: '숨김 처리 코디' })).toBeInTheDocument()
    expect(screen.getByText('숨긴 코디')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '공개' }))
    await waitFor(() => expect(screen.getByText('관리자가 숨긴 코디가 없습니다')).toBeInTheDocument())
    expect(api.called('POST /api/outfits/31/unhide')).toHaveLength(1)
  })

  it('feed_normalUser_hasNoHiddenSection_andNeverAsksForIt', async () => {
    const api = mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/public': { status: 200, body: [others] },
    })
    renderApp('/outfits')
    await screen.findByText('남의 코디')
    expect(screen.queryByRole('heading', { name: '숨김 처리 코디' })).toBeNull()
    expect(api.called('GET /api/outfits/hidden')).toHaveLength(0)
  })

  it('feed_clickNickname_showsThatPersonsOutfits', async () => {
    const api = mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/public': { status: 200, body: [others] },
    })
    renderApp('/outfits')
    await userEvent.click(await screen.findByRole('link', { name: 'user2' }))
    expect(await screen.findByRole('heading', { name: /user2님의 코디/ })).toBeInTheDocument()
    expect(api.called('GET /api/outfits/public').length).toBeGreaterThan(1)
  })

  it('feed_severalSeasonsAndStyles_showAnyOfThem', async () => {
    const card = (id: number, title: string, seasons: string[], styles: string[]) => ({ ...others, id, title, seasons, styles })
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/public': {
        status: 200,
        body: [
          card(11, '여름 캐주얼', ['SUMMER'], ['CASUAL']),
          card(12, '겨울 댄디', ['WINTER'], ['DANDY']),
          card(13, '봄 캐주얼', ['SPRING'], ['CASUAL']),
        ],
      },
    })
    renderApp('/outfits')
    await screen.findByText('봄 캐주얼')
    await userEvent.click(screen.getByRole('button', { name: /^계절/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: '여름' }))
    await userEvent.click(screen.getByRole('checkbox', { name: '겨울' }))
    expect(screen.getByText('여름 캐주얼')).toBeInTheDocument()
    expect(screen.getByText('겨울 댄디')).toBeInTheDocument()
    expect(screen.queryByText('봄 캐주얼')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /^스타일/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: '댄디' }))
    expect(screen.queryByText('여름 캐주얼')).toBeNull()
    await userEvent.click(screen.getByRole('checkbox', { name: '캐주얼' }))
    expect(screen.getByText('여름 캐주얼')).toBeInTheDocument()
  })

  it('feed_search_asksTheServerForThatWord', async () => {
    const api = mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/public': { status: 200, body: [] },
    })
    renderApp('/outfits')
    await userEvent.type(await screen.findByRole('searchbox', { name: '검색어' }), '데님{Enter}')
    expect(await screen.findByText("'데님'이(가) 들어간 코디가 없습니다")).toBeInTheDocument()
    expect(api.called('GET /api/outfits/public')).toHaveLength(2)
    await userEvent.click(screen.getByRole('button', { name: '옷 이름' }))
    await waitFor(() => expect(api.called('GET /api/outfits/public')).toHaveLength(3))
  })

  it('feed_likeAgain_takesItBack', async () => {
    const api = mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/public': { status: 200, body: [{ ...others, likeCount: 4, likedByMe: true }] },
      'DELETE /api/outfits/10/like': { status: 200, body: others },
    })
    renderApp('/outfits')
    await userEvent.click(await screen.findByRole('button', { name: '좋아요' }))
    expect(await screen.findByText('♥ 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '좋아요' })).toHaveAttribute('aria-pressed', 'false')
    expect(api.called('DELETE /api/outfits/10/like')).toHaveLength(1)
  })

  it('feed_likeOwnOutfit_hidesButton', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/public': { status: 200, body: [{ ...others, ownerId: 1, ownerName: 'user1' }] },
    })
    renderApp('/outfits')
    expect(await screen.findByText('남의 코디')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '좋아요' })).toBeNull()
  })

  it('feed_copy_success_navigatesToEditor', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/public': { status: 200, body: [others] },
      'POST /api/outfits/10/copy': { status: 201, body: outfit({ id: 99, title: '남의 코디 (복사)' }) },
      'GET /api/outfits/99': { status: 200, body: outfit({ id: 99, title: '남의 코디 (복사)' }) },
    })
    renderApp('/outfits')
    await userEvent.click(await screen.findByRole('button', { name: '가져오기' }))
    expect(await screen.findByDisplayValue('남의 코디 (복사)')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/editor/99')
  })

  it('feed_visitor_seesOutfitsAndLoginButton_withoutLoggingIn', async () => {
    mockApi({ 'GET /api/outfits/public': { status: 200, body: [others] } })
    renderApp('/outfits', false)
    expect(await screen.findByText('남의 코디')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '로그인' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/outfits')
  })

  it('feed_expiredToken_retriesAsVisitor', async () => {
    let calls = 0
    mockApi({
      'GET /api/auth/me': { status: 401, body: { code: 'UNAUTHORIZED', message: '로그인이 필요합니다.' } },
      'GET /api/outfits/public': () =>
        ++calls === 1
          ? { status: 401, body: { code: 'UNAUTHORIZED', message: '로그인이 필요합니다.' } }
          : { status: 200, body: [others] },
    })
    renderApp('/outfits') // an old token is in storage
    expect(await screen.findByText('남의 코디')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(localStorage.getItem('token')).toBeNull()
  })

  it('feed_visitorLike_goesToLoginAndSendsNothing', async () => {
    const api = mockApi({ 'GET /api/outfits/public': { status: 200, body: [others] } })
    renderApp('/outfits', false)
    await userEvent.click(await screen.findByRole('button', { name: '좋아요' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/login?returnTo=%2Foutfits')
    expect(api.called('POST /api/outfits/10/like')).toHaveLength(0)
  })

  it('header_visitor_hasOnlyTheLoginButton', async () => {
    mockApi({ 'GET /api/outfits/public': { status: 200, body: [] } })
    renderApp('/outfits', false)
    expect(await screen.findByRole('link', { name: '로그인' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '코디 만들기' })).toBeNull()
  })

  it('feed_card_showsTotalPrice_andNewTag', async () => {
    const fresh = { ...others, createdAt: new Date().toISOString(), items: [serverItem('TOP', { price: 19900 }), serverItem('SHOES', { price: 59000 })] }
    mockApi({ 'GET /api/outfits/public': { status: 200, body: [fresh, { ...others, id: 11, title: '오래된 코디', createdAt: '2020-01-01T00:00:00Z' }] } })
    renderApp('/outfits', false)
    expect(await screen.findByText('78,900원')).toBeInTheDocument()
    expect(screen.getAllByText('NEW')).toHaveLength(1)
  })

  it('feed_sortPopular_asksServerForPopularOrder', async () => {
    const api = mockApi({ 'GET /api/outfits/public': { status: 200, body: [others] } })
    renderApp('/outfits', false)
    await screen.findByText('남의 코디')
    await userEvent.click(screen.getByRole('button', { name: '인기순' }))
    await waitFor(() => expect(api.calls.some((c) => c.url.searchParams.get('sort') === 'popular')).toBe(true))
    expect(screen.getByRole('button', { name: '인기순' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('feed_header_hasOnlyTheFeedLink_noCategoryTabs', async () => {
    mockApi({ 'GET /api/outfits/public': { status: 200, body: [others] } })
    renderApp('/outfits', false)
    expect(await screen.findByRole('link', { name: '공개 코디' })).toHaveAttribute('aria-current', 'page')
    expect(screen.queryByRole('link', { name: '신발' })).toBeNull()
  })

  it('feed_likedOutfit_heartIsPressed', async () => {
    mockApi({ 'GET /api/outfits/public': { status: 200, body: [{ ...others, likedByMe: true }] } })
    renderApp('/outfits', false)
    expect(await screen.findByRole('button', { name: '좋아요' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('feed_empty_showsMessage', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/public': { status: 200, body: [] },
    })
    renderApp('/outfits')
    expect(await screen.findByText('공개된 코디가 아직 없습니다')).toBeInTheDocument()
  })

  it('feed_card_showsWhenTheOutfitWasMade', async () => {
    const createdAt = new Date(2026, 11, 5, 12).toISOString()
    mockApi({ 'GET /api/outfits/public': { status: 200, body: [{ ...others, createdAt }] } })
    renderApp('/outfits', false)
    const card = within(await screen.findByTestId(`outfit-${others.id}`))
    expect(card.getByText('2026.12.05')).toHaveAttribute('datetime', createdAt)
  })
})
