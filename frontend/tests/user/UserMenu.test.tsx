import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { me, mockApi, outfit, renderApp } from '../testUtils'

describe('UserMenu', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllGlobals())

  const routes = {
    'GET /api/auth/me': { status: 200, body: me },
    'GET /api/outfits/public': { status: 200, body: [] },
    'GET /api/outfits/mine': {
      status: 200,
      body: [
        outfit({ id: 1, status: 'PUBLISHED', likeCount: 3 }),
        outfit({ id: 2, status: 'DRAFT' }),
        outfit({ id: 3, status: 'HIDDEN', likeCount: 1 }),
      ],
    },
    'GET /api/outfits/liked': {
      status: 200,
      body: [outfit({ id: 9, title: '남의 코디', status: 'PUBLISHED', ownerId: 2, ownerName: 'user2', likedByMe: true })],
    },
  }

  it('userMenu_isClosedUntilTheNameIsPressed', async () => {
    mockApi(routes)
    renderApp('/outfits')
    const name = await screen.findByRole('button', { name: '멋쟁이' })
    expect(name).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('link', { name: '내 정보' })).toBeNull()
    // members create from the menu, not from a second header button
    expect(screen.queryByRole('link', { name: '코디 만들기' })).toBeNull()

    await userEvent.click(name)
    expect(name).toHaveAttribute('aria-expanded', 'true')
    const menu = within(screen.getByRole('list', { name: '내 메뉴' }))
    expect(menu.getByRole('link', { name: '코디 만들기' })).toHaveAttribute('href', '/editor')
    expect(menu.getByRole('link', { name: '내 정보' })).toHaveAttribute('href', '/me')
    expect(menu.getByRole('link', { name: '내 코디' })).toHaveAttribute('href', '/mine')
    expect(menu.getByRole('link', { name: '좋아요 보기' })).toHaveAttribute('href', '/likes')
    expect(menu.getByRole('link', { name: '착용 사진' })).toHaveAttribute('href', '/pictures')
  })

  it('userMenu_closesOnEscapeAndOnOutsidePress', async () => {
    mockApi(routes)
    renderApp('/outfits')
    const name = await screen.findByRole('button', { name: '멋쟁이' })

    await userEvent.click(name)
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('link', { name: '내 정보' })).toBeNull()

    await userEvent.click(name)
    await userEvent.click(screen.getByRole('link', { name: '홈' }))
    expect(screen.queryByRole('link', { name: '내 정보' })).toBeNull()
  })

  it('userMenu_myInfo_showsAccountAndCounts', async () => {
    mockApi(routes)
    renderApp('/outfits')
    await userEvent.click(await screen.findByRole('button', { name: '멋쟁이' }))
    await userEvent.click(screen.getByRole('link', { name: '내 정보' }))

    const page = within(await screen.findByTestId('page-me'))
    expect(screen.queryByRole('list', { name: '내 메뉴' })).toBeNull()
    expect(page.getByText('user1')).toBeInTheDocument()
    expect(page.getByText('멋쟁이')).toBeInTheDocument()
    expect(page.getByText('일반 회원')).toBeInTheDocument()
    expect(await page.findByText('공개 1 · 임시저장 1 · 복사 0 · 비공개 1')).toBeInTheDocument()
    expect(page.getByText('4개')).toBeInTheDocument()
    expect(page.getByText('1개')).toBeInTheDocument()
  })

  it('userMenu_likes_listsLikedOutfits', async () => {
    mockApi(routes)
    renderApp('/outfits')
    await userEvent.click(await screen.findByRole('button', { name: '멋쟁이' }))
    await userEvent.click(screen.getByRole('link', { name: '좋아요 보기' }))

    const page = within(await screen.findByTestId('page-likes'))
    expect(await page.findByRole('link', { name: '남의 코디' })).toHaveAttribute('href', '/outfits/9')
    expect(page.getByRole('link', { name: 'user2' })).toHaveAttribute('href', '/outfits?owner=2')
  })

  it('likes_empty_pointsToThePublicFeed', async () => {
    mockApi({ ...routes, 'GET /api/outfits/liked': { status: 200, body: [] } })
    renderApp('/likes')
    const page = within(await screen.findByTestId('page-likes'))
    expect(await page.findByRole('link', { name: '공개 코디 둘러보기' })).toHaveAttribute('href', '/outfits')
  })

  it('likes_withoutLogin_goesToLogin', async () => {
    mockApi(routes)
    renderApp('/likes', false)
    expect(await screen.findByRole('heading', { name: '로그인' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/login?returnTo=%2Flikes')
  })

  it('nickname_canBeChanged_andTheHeaderFollows', async () => {
    const api = mockApi({ ...routes, 'PUT /api/auth/me/nickname': { status: 200, body: { ...me, nickname: '새이름' } } })
    renderApp('/me')
    await userEvent.click(await screen.findByRole('button', { name: '변경' }))
    const input = screen.getByLabelText('새 닉네임')
    expect(input).toHaveValue('멋쟁이')
    await userEvent.clear(input)
    await userEvent.type(input, '새이름')
    await userEvent.click(input.closest('form')!.querySelector('button[type=submit]')!)

    expect(await screen.findByRole('button', { name: '새이름' })).toBeInTheDocument()
    expect(api.bodyOf('PUT /api/auth/me/nickname')).toEqual({ nickname: '새이름' })
    expect(screen.queryByLabelText('새 닉네임')).toBeNull()
  })

  it('nickname_taken_showsTheMessage_andCanBeCancelled', async () => {
    mockApi({
      ...routes,
      'PUT /api/auth/me/nickname': { status: 409, body: { code: 'DUPLICATE', message: '이미 사용 중인 닉네임입니다.' } },
    })
    renderApp('/me')
    await userEvent.click(await screen.findByRole('button', { name: '변경' }))
    await userEvent.type(screen.getByLabelText('새 닉네임'), '{Enter}')
    expect(await screen.findByText('이미 사용 중인 닉네임입니다.')).toBeInTheDocument()

    await userEvent.click(screen.getByLabelText('새 닉네임').closest('form')!.querySelector('button[type=button]')!)
    expect(screen.queryByLabelText('새 닉네임')).toBeNull()
    expect(screen.getByRole('button', { name: '멋쟁이' })).toBeInTheDocument()
  })
})
