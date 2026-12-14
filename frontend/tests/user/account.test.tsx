import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { me, mockApi, renderApp } from '../testUtils'

const mePage = {
  'GET /api/auth/me': { status: 200, body: me },
  'GET /api/outfits/mine': { status: 200, body: [] },
  'GET /api/outfits/liked': { status: 200, body: [] },
  'GET /api/outfits/public': { status: 200, body: [] },
}

describe('show password', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllGlobals())

  it.each(['/login', '/signup'])('showPassword_onAuthForm_togglesWithoutSubmitting %s', async (path) => {
    const api = mockApi({})
    renderApp(path, false)
    const input = await screen.findByLabelText('비밀번호')
    await userEvent.type(input, 'secret-123')
    expect(input).toHaveAttribute('type', 'password')

    const toggle = screen.getByRole('button', { name: '비밀번호 보기' })
    await userEvent.click(toggle)
    expect(input).toHaveAttribute('type', 'text')
    expect(input).toHaveValue('secret-123')
    expect(toggle).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(toggle)
    expect(input).toHaveAttribute('type', 'password')
    expect(api.calls).toHaveLength(0)
  })
})

describe('account settings', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  async function fillPasswords(current: string, next: string, again: string) {
    const form = within(await screen.findByRole('form', { name: '비밀번호 변경' }))
    await userEvent.type(form.getByLabelText('현재 비밀번호'), current)
    await userEvent.type(form.getByLabelText('새 비밀번호'), next)
    await userEvent.type(form.getByLabelText('새 비밀번호 확인'), again)
    await userEvent.click(form.getByRole('button', { name: '비밀번호 바꾸기' }))
    return form
  }

  it('changePassword_sendsBothAndClearsTheFields', async () => {
    const api = mockApi({ ...mePage, 'PUT /api/auth/password': { status: 200, body: { token: 'new-token', user: me } } })
    renderApp('/me')
    const form = await fillPasswords('old-pass-1', 'new-pass-22', 'new-pass-22')

    expect(await form.findByRole('status')).toHaveTextContent('비밀번호를 바꿨습니다')
    expect(api.bodyOf('PUT /api/auth/password')).toEqual({ currentPassword: 'old-pass-1', newPassword: 'new-pass-22' })
    expect(form.getByLabelText('현재 비밀번호')).toHaveValue('')
    expect(Object.values(localStorage)).toContain('new-token')
  })

  it('changePassword_mismatch_sendsNothing', async () => {
    const api = mockApi(mePage)
    renderApp('/me')
    const form = await fillPasswords('old-pass-1', 'new-pass-22', 'new-pass-23')

    expect(form.getByRole('alert')).toHaveTextContent('새 비밀번호가 서로 다릅니다')
    expect(api.called('PUT /api/auth/password')).toHaveLength(0)
  })

  it('changePassword_serverRefuses_showsItsMessage_andStaysLoggedIn', async () => {
    mockApi({
      ...mePage,
      'PUT /api/auth/password': { status: 400, body: { code: 'VALIDATION', message: '현재 비밀번호가 올바르지 않습니다.' } },
    })
    renderApp('/me')
    const form = await fillPasswords('wrong-pass', 'new-pass-22', 'new-pass-22')

    expect(await form.findByRole('alert')).toHaveTextContent('현재 비밀번호가 올바르지 않습니다.')
    expect(localStorage.getItem('token')).toBe('tok')
  })

  async function submitDelete() {
    const form = within(await screen.findByRole('form', { name: '회원 탈퇴' }))
    await userEvent.type(form.getByLabelText('탈퇴 확인 비밀번호'), 'old-pass-1')
    await userEvent.click(form.getByRole('button', { name: '회원 탈퇴' }))
    return form
  }

  it('deleteAccount_confirmed_logsOutAndGoesHome', async () => {
    const api = mockApi({ ...mePage, 'DELETE /api/auth/me': { status: 204 } })
    renderApp('/me')
    const form = await submitDelete()
    expect(api.called('DELETE /api/auth/me')).toHaveLength(0)
    await userEvent.click(form.getByRole('button', { name: '탈퇴하기' }))

    expect(await screen.findByRole('link', { name: '로그인' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/'))
    expect(localStorage.getItem('token')).toBeNull()
    expect(api.bodyOf('DELETE /api/auth/me')).toEqual({ password: 'old-pass-1' })
  })

  it('deleteAccount_cancelled_sendsNothing', async () => {
    const api = mockApi(mePage)
    renderApp('/me')
    const form = await submitDelete()
    await userEvent.click(form.getByRole('button', { name: '취소' }))

    expect(form.getByRole('button', { name: '회원 탈퇴' })).toBeInTheDocument()
    expect(api.called('DELETE /api/auth/me')).toHaveLength(0)
    expect(localStorage.getItem('token')).toBe('tok')
  })

  it('deleteAccount_serverRefuses_showsItsMessage_andStaysLoggedIn', async () => {
    mockApi({ ...mePage, 'DELETE /api/auth/me': { status: 400, body: { code: 'VALIDATION', message: '비밀번호가 올바르지 않습니다.' } } })
    renderApp('/me')
    const form = await submitDelete()
    await userEvent.click(form.getByRole('button', { name: '탈퇴하기' }))

    expect(await form.findByRole('alert')).toHaveTextContent('비밀번호가 올바르지 않습니다.')
    expect(localStorage.getItem('token')).toBe('tok')
  })
})
