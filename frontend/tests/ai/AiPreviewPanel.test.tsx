import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import AiPreviewPanel, { forgetPictures } from '../../src/ai/AiPreviewPanel'
import { mockApi } from '../testUtils'

import userEvent from '@testing-library/user-event'

const status = (over = {}) => ({ status: 200, body: { enabled: true, dailyLimit: 5, remainingToday: 3, ...over } })

describe('AiPreviewPanel', () => {
  beforeEach(() => {
    localStorage.clear()
    forgetPictures()
  })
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
    mockApi({ 'GET /api/ai/status': status() })
    // mockApi routes answer synchronously, so the POST is held back by wrapping the stubbed fetch
    const original = globalThis.fetch
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? pending.then((r) => new Response(JSON.stringify(r.body), { status: r.status, headers: { 'Content-Type': 'application/json' } }))
        : original(url, init),
    )
    render(<AiPreviewPanel outfitId={1} />)
    expect(await screen.findByText('오늘 3회 남음')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'AI 합성 미리보기' }))
    await userEvent.click(screen.getByRole('button', { name: '합성하기' }))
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
    await userEvent.click(screen.getByRole('button', { name: '합성하기' }))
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
    await userEvent.click(screen.getByRole('button', { name: '합성하기' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('모두 사용했습니다')
    expect(screen.getByRole('button', { name: 'AI 합성 미리보기' })).toBeDisabled()
  })

  it('noRemaining_atStart_disablesButton', async () => {
    mockApi({ 'GET /api/ai/status': status({ remainingToday: 0 }) })
    render(<AiPreviewPanel outfitId={1} />)
    expect(await screen.findByText('오늘 0회 남음')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'AI 합성 미리보기' })).toBeDisabled()
  })

  it('cancelConfirm_makesNoRequest', async () => {
    const posts: string[] = []
    mockApi({ 'GET /api/ai/status': status() })
    const original = globalThis.fetch
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') posts.push(url)
      return original(url, init)
    })
    render(<AiPreviewPanel outfitId={1} />)
    await userEvent.click(await screen.findByRole('button', { name: 'AI 합성 미리보기' }))
    expect(screen.getByText(/요금이 발생합니다/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '취소' }))
    expect(screen.queryByText(/요금이 발생합니다/)).toBeNull()
    expect(posts).toEqual([])
  })

  it('samePictureIsReused_untilTheOutfitIsSavedAgain', async () => {
    mockApi({
      'GET /api/ai/status': status(),
      'POST /api/outfits/1/ai-preview': { status: 200, body: { mimeType: 'image/png', imageBase64: 'AAEC', remainingToday: 2 } },
    })
    const first = render(<AiPreviewPanel outfitId={1} savedVersion={1} />)
    await userEvent.click(await screen.findByRole('button', { name: 'AI 합성 미리보기' }))
    await userEvent.click(screen.getByRole('button', { name: '합성하기' }))
    expect(await screen.findByAltText('AI 합성 결과')).toBeInTheDocument()
    first.unmount()

    // opened again with nothing saved in between: the picture is there without any new request
    const second = render(<AiPreviewPanel outfitId={1} savedVersion={1} />)
    expect(screen.getByAltText('AI 합성 결과')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: '다시 합성하기' })).toBeInTheDocument()

    // saved again: the old picture no longer matches
    second.rerender(<AiPreviewPanel outfitId={1} savedVersion={2} />)
    expect(screen.queryByAltText('AI 합성 결과')).toBeNull()
  })
})
