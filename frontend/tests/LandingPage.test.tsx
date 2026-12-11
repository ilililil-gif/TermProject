import { beforeEach, describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mockApi, outfit, renderApp } from './testUtils'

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

  it('home_hero_showsTopBottomShoes_thenTheMannequinWearingThem', async () => {
    mockApi({ 'GET /api/outfits/public': { status: 200, body: [] } })
    renderApp('/', false)

    const pieces = await screen.findByRole('list', { name: '오늘의 조합' })
    const labels = within(pieces)
      .getAllByRole('listitem')
      .map((li) => li.querySelector('.piece-category')?.textContent)
    expect(labels).toEqual(['상의', '하의', '신발'])
    expect(within(pieces).getByRole('img', { name: '부클 래글런 크롭 라운드 니트 OATMEAL' })).toHaveAttribute('src', '/demo/top2.webp')
    expect(screen.getByTestId('hero-look')).toHaveTextContent('합계 293,070원')
    const credits = screen.getByRole('complementary', { name: '옷 사진 출처' })
    expect(within(credits).getByRole('link', { name: '킨치 PIMO 샌드' })).toHaveAttribute(
      'href',
      'https://www.musinsa.com/products/5110946',
    )
    expect(screen.getByRole('img', { name: /^마네킹이 입은 옷: /, hidden: true })).toHaveAttribute('src', '/look/worn.webp')
  })

  it('home_createButton_asksVisitorToLogIn', async () => {
    mockApi({ 'GET /api/outfits/public': { status: 200, body: [] } })
    renderApp('/', false)
    // the hero and the closing band each have one; the header has none
    await userEvent.click((await screen.findAllByRole('link', { name: '코디 만들기' }))[0])

    expect(await screen.findByTestId('location')).toHaveTextContent('/login?returnTo=%2Feditor')
  })
})
