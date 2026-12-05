import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { me, mockApi, outfit, renderApp, serverItem } from '../testUtils'

vi.mock('../lib/cutout', () => ({ getCutout: async (i: { imageUrl: string }) => ({ url: i.imageUrl, removed: false }) }))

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

  it('header_visitorCreate_goesToLogin', async () => {
    mockApi({ 'GET /api/outfits/public': { status: 200, body: [] } })
    renderApp('/outfits', false)
    // the header link comes first; the feed has a second "코디 만들기" button
    await userEvent.click((await screen.findAllByRole('link', { name: '코디 만들기' }))[0])
    expect(await screen.findByRole('button', { name: '로그인' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/login?returnTo=%2Feditor')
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

  it('feed_categoryFilter_showsOnlyOutfitsContainingIt', async () => {
    const withShoes = { ...others, id: 11, title: '신발 코디', items: [serverItem('SHOES')] }
    const topOnly = { ...others, id: 12, title: '상의만 코디', items: [serverItem('TOP')] }
    mockApi({ 'GET /api/outfits/public': { status: 200, body: [withShoes, topOnly] } })
    renderApp('/outfits?category=SHOES', false)
    expect(await screen.findByText('신발 코디')).toBeInTheDocument()
    expect(screen.queryByText('상의만 코디')).toBeNull()
    expect(screen.getByRole('link', { name: '신발' })).toHaveAttribute('aria-current', 'page')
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
})
