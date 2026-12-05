import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { me, mockApi, outfit, renderApp } from '../testUtils'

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
    renderApp('/public')
    await userEvent.click(await screen.findByRole('button', { name: '좋아요' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('이미 좋아요를 누른 코디입니다')
  })

  it('feed_like_success_updatesCount', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/public': { status: 200, body: [others] },
      'POST /api/outfits/10/like': { status: 201, body: { ...others, likeCount: 4, likedByMe: true } },
    })
    renderApp('/public')
    expect(await screen.findByText('♥ 3')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '좋아요' }))
    expect(await screen.findByText('♥ 4')).toBeInTheDocument()
  })

  it('feed_likeOwnOutfit_hidesButton', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/public': { status: 200, body: [{ ...others, ownerId: 1, ownerName: 'user1' }] },
    })
    renderApp('/public')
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
    renderApp('/public')
    await userEvent.click(await screen.findByRole('button', { name: '가져오기' }))
    expect(await screen.findByDisplayValue('남의 코디 (복사)')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/editor/99')
  })

  it('feed_empty_showsMessage', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/public': { status: 200, body: [] },
    })
    renderApp('/public')
    expect(await screen.findByText('공개된 코디가 아직 없습니다')).toBeInTheDocument()
  })
})
