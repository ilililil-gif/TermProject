import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AiPreviewPanel from './AiPreviewPanel'
import { mockApi } from '../testUtils'

const status = (over = {}) => ({ status: 200, body: { enabled: true, dailyLimit: 5, remainingToday: 3, ...over } })

describe('AiPreviewPanel', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllGlobals())

  it('disabledWithMessage_whenServerHasNoKey', async () => {
    mockApi({ 'GET /api/ai/status': status({ enabled: false }) })
    render(<AiPreviewPanel outfitId={1} />)
    expect(await screen.findByText('AI 합성은 이 서버에서 사용할 수 없습니다')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'AI 합성 미리보기' })).toBeDisabled()
  })

  it('disabled_withoutSavedOutfit', async () => {
    mockApi({ 'GET /api/ai/status': status() })
    render(<AiPreviewPanel outfitId={null} />)
    expect(await screen.findByText('저장한 뒤에 사용할 수 있습니다')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'AI 합성 미리보기' })).toBeDisabled()
  })

  it('statusFailure_isQuiet_noAlert', async () => {
    mockApi({})
    render(<AiPreviewPanel outfitId={1} />)
    expect(await screen.findByRole('button', { name: 'AI 합성 미리보기' })).toBeDisabled()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('click_showsLoading_thenImage_andUpdatesRemaining', async () => {
    let finish: (v: { status: number; body: unknown }) => void = () => {}
    const pending = new Promise<{ status: number; body: unknown }>((r) => (finish = r))
    mockApi({
      'GET /api/ai/status': status(),
      // route handlers are synchronous, so resolve through a promise-returning fetch wrapper below
    })
    const original = globalThis.fetch
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? pending.then((r) => new Response(JSON.stringify(r.body), { status: r.status, headers: { 'Content-Type': 'application/json' } }))
        : original(url, init),
    )
    render(<AiPreviewPanel outfitId={1} />)
    expect(await screen.findByText('오늘 3회 남음')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'AI 합성 미리보기' }))
    expect(await screen.findByText('AI가 합성 중입니다… (최대 1분)')).toBeInTheDocument()
    finish({ status: 200, body: { mimeType: 'image/png', imageBase64: 'AAEC', remainingToday: 2 } })
    const img = await screen.findByAltText('AI 합성 결과')
    expect(img).toHaveAttribute('src', 'data:image/png;base64,AAEC')
    expect(screen.getByText('오늘 2회 남음')).toBeInTheDocument()
    expect(screen.queryByText('AI가 합성 중입니다… (최대 1분)')).toBeNull()
  })

  it('upstreamError_showsServerMessage_andButtonStaysUsable', async () => {
    mockApi({
      'GET /api/ai/status': status(),
      'POST /api/outfits/1/ai-preview': { status: 502, body: { code: 'UPSTREAM_ERROR', message: 'AI 서비스가 응답하지 않습니다.' } },
    })
    render(<AiPreviewPanel outfitId={1} />)
    await userEvent.click(await screen.findByRole('button', { name: 'AI 합성 미리보기' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('AI 서비스가 응답하지 않습니다.')
    expect(screen.getByRole('button', { name: 'AI 합성 미리보기' })).toBeEnabled()
    expect(screen.queryByAltText('AI 합성 결과')).toBeNull()
  })

  it('quotaExceeded_showsMessage_andDisablesButton', async () => {
    mockApi({
      'GET /api/ai/status': status({ remainingToday: 1 }),
      'POST /api/outfits/1/ai-preview': { status: 429, body: { code: 'QUOTA_EXCEEDED', message: '오늘의 AI 합성 횟수(5회)를 모두 사용했습니다.' } },
    })
    render(<AiPreviewPanel outfitId={1} />)
    await userEvent.click(await screen.findByRole('button', { name: 'AI 합성 미리보기' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('모두 사용했습니다')
    expect(screen.getByRole('button', { name: 'AI 합성 미리보기' })).toBeDisabled()
  })

  it('noRemaining_atStart_disablesButton', async () => {
    mockApi({ 'GET /api/ai/status': status({ remainingToday: 0 }) })
    render(<AiPreviewPanel outfitId={1} />)
    expect(await screen.findByText('오늘 0회 남음')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'AI 합성 미리보기' })).toBeDisabled()
  })
})
