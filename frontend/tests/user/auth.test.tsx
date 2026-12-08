import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import userEvent from '@testing-library/user-event'
import App from '../../src/App'

describe('AuthPages', () => {

  function respond(routes: Record<string, { status: number; body?: unknown }>) {
    const fn = vi.fn(async (url: string, init?: RequestInit) => {
      const key = `${init?.method ?? 'GET'} ${url}`
      const r = routes[key]
      if (!r) throw new Error('unmocked ' + key)
      return new Response(r.body === undefined ? null : JSON.stringify(r.body), {
        status: r.status,
        headers: { 'Content-Type': 'application/json' },
      })
    })
    vi.stubGlobal('fetch', fn)
    return fn
  }

  const user = { id: 1, username: 'user1', nickname: '멋쟁이', role: 'USER' }
  const lists = {
    'GET /api/outfits/mine': { status: 200, body: [] },
    'GET /api/outfits/public': { status: 200, body: [] },
  }

  function renderAt(path: string) {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    )
  }

  describe('auth pages', () => {
    beforeEach(() => localStorage.clear())
    afterEach(() => vi.unstubAllGlobals())

    it('login_success_storesTokenAndNavigatesToReturnToOrMine', async () => {
      respond({ ...lists, 'POST /api/auth/login': { status: 200, body: { token: 'tok', user } } })
      renderAt('/login?returnTo=/outfits')
      await userEvent.type(screen.getByLabelText('아이디'), 'user1')
      await userEvent.type(screen.getByLabelText('비밀번호'), 'password1!')
      await userEvent.click(screen.getByRole('button', { name: '로그인' }))
      expect(await screen.findByTestId('page-public')).toBeInTheDocument()
      expect(localStorage.getItem('token')).toBe('tok')
    })

    it('login_withoutReturnTo_goesToMine', async () => {
      respond({ ...lists, 'POST /api/auth/login': { status: 200, body: { token: 'tok', user } } })
      renderAt('/login')
      await userEvent.type(screen.getByLabelText('아이디'), 'user1')
      await userEvent.type(screen.getByLabelText('비밀번호'), 'password1!')
      await userEvent.click(screen.getByRole('button', { name: '로그인' }))
      expect(await screen.findByTestId('page-mine')).toBeInTheDocument()
    })

    it('login_failure_showsServerMessage', async () => {
      respond({
        'POST /api/auth/login': { status: 401, body: { code: 'UNAUTHORIZED', message: '아이디 또는 비밀번호가 올바르지 않습니다' } },
      })
      renderAt('/login')
      await userEvent.type(screen.getByLabelText('아이디'), 'user1')
      await userEvent.type(screen.getByLabelText('비밀번호'), 'wrong-pass')
      await userEvent.click(screen.getByRole('button', { name: '로그인' }))
      expect(await screen.findByRole('alert')).toHaveTextContent('아이디 또는 비밀번호가 올바르지 않습니다')
      expect(localStorage.getItem('token')).toBeNull()
    })

    it('signup_showsFieldErrorFrom400', async () => {
      respond({ 'POST /api/auth/signup': { status: 400, body: { code: 'VALIDATION', message: 'username: 3~20자' } } })
      renderAt('/signup')
      await userEvent.type(screen.getByLabelText('아이디'), 'ab')
      await userEvent.type(screen.getByLabelText('비밀번호'), 'password1!')
      await userEvent.click(screen.getByRole('button', { name: '가입' }))
      expect(await screen.findByRole('alert')).toHaveTextContent('username: 3~20자')
    })

    it('loginForm_hasNoNicknameField', () => {
      respond({})
      renderAt('/login')
      expect(screen.queryByLabelText('닉네임')).toBeNull()
    })

    it('signup_success_thenLogsInAndGoesToMine', async () => {
      const fn = respond({
        ...lists,
        'POST /api/auth/signup': { status: 201, body: user },
        'POST /api/auth/login': { status: 200, body: { token: 'tok2', user } },
      })
      renderAt('/signup')
      await userEvent.type(screen.getByLabelText('아이디'), 'user1')
      await userEvent.type(screen.getByLabelText('닉네임'), '멋쟁이')
      await userEvent.type(screen.getByLabelText('비밀번호'), 'password1!')
      await userEvent.click(screen.getByRole('button', { name: '가입' }))
      expect(await screen.findByTestId('page-mine')).toBeInTheDocument()
      expect(localStorage.getItem('token')).toBe('tok2')
      const sent = fn.mock.calls.find((c) => c[0] === '/api/auth/signup') as unknown as [string, { body: string }]
      expect(JSON.parse(sent[1].body)).toEqual({ username: 'user1', nickname: '멋쟁이', password: 'password1!' })
    })

    it('logout_clearsTokenAndGoesToLogin', async () => {
      localStorage.setItem('token', 'tok')
      respond({ ...lists, 'GET /api/auth/me': { status: 200, body: user } })
      renderAt('/mine')
      expect(await screen.findByTestId('page-mine')).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: '로그아웃' }))
      await waitFor(() => expect(screen.getByRole('button', { name: '로그인' })).toBeInTheDocument())
      expect(localStorage.getItem('token')).toBeNull()
    })

    it('app_onStartWithStoredToken_loadsUserFromMe', async () => {
      localStorage.setItem('token', 'tok')
      const fn = respond({ ...lists, 'GET /api/auth/me': { status: 200, body: user } })
      renderAt('/mine')
      // the header shows the nickname, not the login id
      expect(await screen.findByText('멋쟁이')).toBeInTheDocument()
      expect(screen.queryByText('user1')).toBeNull()
      expect(fn).toHaveBeenCalledWith('/api/auth/me', expect.anything())
    })

    it('app_onStartWithExpiredToken_clearsTokenAndGoesToLogin', async () => {
      localStorage.setItem('token', 'old')
      respond({ 'GET /api/auth/me': { status: 401, body: { code: 'UNAUTHORIZED', message: 'x' } } })
      renderAt('/mine')
      expect(await screen.findByRole('button', { name: '로그인' })).toBeInTheDocument()
      expect(localStorage.getItem('token')).toBeNull()
    })
  })
})

describe('guard', () => {

  describe('RequireAuth', () => {
    beforeEach(() => localStorage.clear())
    afterEach(() => vi.unstubAllGlobals())

    it('requireAuth_redirectsToLoginWithReturnTo', async () => {
      render(
        <MemoryRouter initialEntries={['/mine']}>
          <App />
        </MemoryRouter>,
      )
      expect(await screen.findByRole('button', { name: '로그인' })).toBeInTheDocument()
      expect(screen.getByTestId('location')).toHaveTextContent('/login?returnTo=%2Fmine')
    })
  })
})
