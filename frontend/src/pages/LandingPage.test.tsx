import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mockApi, outfit, renderApp } from '../testUtils'

vi.mock('../lib/cutout', () => ({ getCutout: async (i: { imageUrl: string }) => ({ url: i.imageUrl, removed: false }) }))

describe('LandingPage', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  it('home_visitor_seesIntroductionFirst_notTheFeed', async () => {
    mockApi({ 'GET /api/outfits/public': { status: 200, body: [] } })
    renderApp('/', false)

    expect(await screen.findByTestId('page-landing')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('사기 전에')
    expect(screen.queryByTestId('page-public')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: '로그인' })).toBeInTheDocument()
  })

  it('home_showsPopularOutfitsPreview_andLinksToTheFeed', async () => {
    const popular = outfit({ id: 11, title: '인기 코디', status: 'PUBLISHED', ownerId: 2, ownerName: 'user2', likeCount: 9 })
    mockApi({ 'GET /api/outfits/public': { status: 200, body: [popular] } })
    renderApp('/', false)

    const list = await screen.findByTestId('landing-popular')
    expect(within(list).getByText('인기 코디')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: '다른 사람 코디 구경하기' })[0]).toHaveAttribute('href', '/outfits')
  })

  it('home_previewFailure_isIgnored', async () => {
    mockApi({ 'GET /api/outfits/public': { status: 500, body: { code: 'ERROR', message: '서버 오류' } } })
    renderApp('/', false)

    expect(await screen.findByTestId('page-landing')).toBeInTheDocument()
    expect(screen.queryByTestId('landing-popular')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('home_createButton_asksVisitorToLogIn', async () => {
    mockApi({ 'GET /api/outfits/public': { status: 200, body: [] } })
    renderApp('/', false)
    // header, hero and closing band each have one; the hero's is the second
    await userEvent.click((await screen.findAllByRole('link', { name: '코디 만들기' }))[1])

    expect(await screen.findByTestId('location')).toHaveTextContent('/login?returnTo=%2Feditor')
  })
})
