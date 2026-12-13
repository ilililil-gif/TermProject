import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { me, mockApi, outfit, renderApp } from '../testUtils'

const hidden = outfit({ id: 31, title: '숨긴 코디', status: 'HIDDEN', ownerId: 2, ownerName: 'user2', hiddenByAdmin: true })

describe('AdminPage', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllGlobals())

  it('admin_buttonOpensTheHiddenOutfits_andCanPublishThemAgain', async () => {
    const api = mockApi({
      'GET /api/auth/me': { status: 200, body: { ...me, role: 'ADMIN' } },
      'GET /api/outfits/public': { status: 200, body: [] },
      'GET /api/outfits/hidden': { status: 200, body: [hidden] },
      'POST /api/outfits/31/unhide': { status: 200, body: { ...hidden, status: 'PUBLISHED', hiddenByAdmin: false } },
    })
    renderApp('/outfits')
    await userEvent.click(await screen.findByRole('link', { name: '관리자' }))
    expect(await screen.findByRole('heading', { name: '숨김 처리 코디' })).toBeInTheDocument()
    expect(screen.getByText('숨긴 코디')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '공개' }))
    await waitFor(() => expect(screen.getByText('관리자가 숨긴 코디가 없습니다')).toBeInTheDocument())
    expect(api.called('POST /api/outfits/31/unhide')).toHaveLength(1)
  })

  it('normalUser_hasNoAdminButton_andIsSentHomeFromThePage', async () => {
    const api = mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/public': { status: 200, body: [] },
    })
    renderApp('/admin')
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/'))
    expect(screen.queryByRole('link', { name: '관리자' })).toBeNull()
    expect(api.called('GET /api/outfits/hidden')).toHaveLength(0)
  })
})
