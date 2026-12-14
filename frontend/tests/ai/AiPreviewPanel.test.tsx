import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { ReactElement } from 'react'
import AiPreviewPanel, { forgetPictures } from '../../src/ai/AiPreviewPanel'
import { mockApi } from '../testUtils'

import userEvent from '@testing-library/user-event'

const status = (over = {}) => ({ status: 200, body: { enabled: true, dailyLimit: 5, remainingToday: 3, ...over } })

// The panel has a link to another page of the site, so it needs a router around it.
const show = (ui: ReactElement) => render(ui, { wrapper: MemoryRouter })

describe('AiPreviewPanel', () => {
  beforeEach(() => {
    localStorage.clear()
    forgetPictures()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('disabledWithMessage_whenServerHasNoKey', async () => {
    mockApi({ 'GET /api/ai/status': status({ enabled: false }) })
    show(<AiPreviewPanel outfitId={1} />)
    expect(await screen.findByText('AI 체형 피팅은 이 서버에서 사용할 수 없습니다')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'AI 피팅 미리보기' })).toBeDisabled()
  })

  it('disabled_withoutSavedOutfit', async () => {
    mockApi({ 'GET /api/ai/status': status() })
    show(<AiPreviewPanel outfitId={null} />)
    expect(await screen.findByText('저장한 뒤에 사용할 수 있습니다')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'AI 피팅 미리보기' })).toBeDisabled()
  })

  it('statusFailure_isQuiet_noAlert', async () => {
    mockApi({})
    show(<AiPreviewPanel outfitId={1} />)
    expect(await screen.findByRole('button', { name: 'AI 피팅 미리보기' })).toBeDisabled()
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
    show(<AiPreviewPanel outfitId={1} />)
    expect(await screen.findByText('오늘 3회 남음')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'AI 피팅 미리보기' }))
    await userEvent.click(screen.getByRole('button', { name: '피팅하기' }))
    expect(await screen.findByText('AI가 피팅 중입니다… (최대 1분)')).toBeInTheDocument()
    finish({ status: 200, body: { mimeType: 'image/png', imageBase64: 'AAEC', remainingToday: 2 } })
    const img = await screen.findByAltText('AI 체형 피팅 결과')
    expect(img).toHaveAttribute('src', 'data:image/png;base64,AAEC')
    expect(screen.getByText('오늘 2회 남음')).toBeInTheDocument()
    expect(screen.queryByText('AI가 피팅 중입니다… (최대 1분)')).toBeNull()
  })

  it('upstreamError_showsServerMessage_andButtonStaysUsable', async () => {
    mockApi({
      'GET /api/ai/status': status(),
      'POST /api/outfits/1/ai-preview': { status: 502, body: { code: 'UPSTREAM_ERROR', message: 'AI 서비스가 응답하지 않습니다.' } },
    })
    show(<AiPreviewPanel outfitId={1} />)
    await userEvent.click(await screen.findByRole('button', { name: 'AI 피팅 미리보기' }))
    await userEvent.click(screen.getByRole('button', { name: '피팅하기' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('AI 서비스가 응답하지 않습니다.')
    expect(screen.getByRole('button', { name: 'AI 피팅 미리보기' })).toBeEnabled()
    expect(screen.queryByAltText('AI 체형 피팅 결과')).toBeNull()
  })

  it('quotaExceeded_showsMessage_andDisablesButton', async () => {
    mockApi({
      'GET /api/ai/status': status({ remainingToday: 1 }),
      'POST /api/outfits/1/ai-preview': { status: 429, body: { code: 'QUOTA_EXCEEDED', message: '오늘의 AI 체형 피팅 횟수(5회)를 모두 사용했습니다.' } },
    })
    show(<AiPreviewPanel outfitId={1} />)
    await userEvent.click(await screen.findByRole('button', { name: 'AI 피팅 미리보기' }))
    await userEvent.click(screen.getByRole('button', { name: '피팅하기' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('모두 사용했습니다')
    expect(screen.getByRole('button', { name: 'AI 피팅 미리보기' })).toBeDisabled()
  })

  it('noRemaining_atStart_disablesButton', async () => {
    mockApi({ 'GET /api/ai/status': status({ remainingToday: 0 }) })
    show(<AiPreviewPanel outfitId={1} />)
    expect(await screen.findByText('오늘 0회 남음')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'AI 피팅 미리보기' })).toBeDisabled()
  })

  it('cancelConfirm_makesNoRequest', async () => {
    const posts: string[] = []
    mockApi({ 'GET /api/ai/status': status() })
    const original = globalThis.fetch
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') posts.push(url)
      return original(url, init)
    })
    show(<AiPreviewPanel outfitId={1} />)
    await userEvent.click(await screen.findByRole('button', { name: 'AI 피팅 미리보기' }))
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
    const first = show(<AiPreviewPanel outfitId={1} savedVersion={1} />)
    await userEvent.click(await screen.findByRole('button', { name: 'AI 피팅 미리보기' }))
    await userEvent.click(screen.getByRole('button', { name: '피팅하기' }))
    expect(await screen.findByAltText('AI 체형 피팅 결과')).toBeInTheDocument()
    first.unmount()

    // opened again with nothing saved in between: the picture is there without any new request
    const second = show(<AiPreviewPanel outfitId={1} savedVersion={1} />)
    expect(screen.getByAltText('AI 체형 피팅 결과')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: '다시 피팅하기' })).toBeInTheDocument()

    // saved again: the old picture no longer matches
    second.rerender(<AiPreviewPanel outfitId={1} savedVersion={2} />)
    expect(screen.queryByAltText('AI 체형 피팅 결과')).toBeNull()
  })

  const picture = { status: 200, body: { mimeType: 'image/png', imageBase64: 'AAEC', remainingToday: 2 } }
  const body = { height: 160, weight: null, shoulder: null, waist: null, hip: null, leg: null, chest: null, arm: null, thigh: null, torso: null, type: null }
  const mom = { status: 200, body: [{ id: 3, name: '엄마', body }, { id: 4, name: '아빠', body }] }

  it('withASavedBody_sendsItsId_warnsAboutGoogle_andAnnouncesTheKeptPicture', async () => {
    const api = mockApi({
      'GET /api/ai/status': status(),
      'GET /api/auth/me/bodies': mom,
      'POST /api/outfits/1/ai-preview': { status: 200, body: { ...picture.body, saved: true } },
    })
    show(<AiPreviewPanel outfitId={1} />)
    await waitFor(() => expect(screen.getByRole('button', { name: 'AI 피팅 미리보기' })).toBeEnabled())
    await userEvent.click(screen.getByRole('button', { name: 'AI 피팅 미리보기' }))
    expect(screen.getByText(/‘엄마’의 치수/)).toHaveTextContent('Google')
    await userEvent.click(screen.getByRole('button', { name: '피팅하기' }))
    expect(await screen.findByRole('status')).toHaveTextContent('착용 사진에 저장했습니다')
    expect(screen.getByRole('link', { name: '보러 가기' })).toHaveAttribute('href', '/pictures')
    expect(api.bodyOf('POST /api/outfits/1/ai-preview')).toEqual({ bodyId: 3 })
  })

  // A plain <a> would reload the whole page, and the login token (kept in memory only) would be gone.
  it('keptPictureLink_movesInsideTheApp_withoutReloadingThePage', async () => {
    mockApi({ 'GET /api/ai/status': status(), 'POST /api/outfits/1/ai-preview': { status: 200, body: { ...picture.body, saved: true } } })
    render(
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<AiPreviewPanel outfitId={1} />} />
          <Route path="/pictures" element={<p>pictures page</p>} />
        </Routes>
      </MemoryRouter>,
    )
    await waitFor(() => expect(screen.getByRole('button', { name: 'AI 피팅 미리보기' })).toBeEnabled())
    await userEvent.click(screen.getByRole('button', { name: 'AI 피팅 미리보기' }))
    await userEvent.click(screen.getByRole('button', { name: '피팅하기' }))
    await userEvent.click(await screen.findByRole('link', { name: '보러 가기' }))
    expect(screen.getByText('pictures page')).toBeInTheDocument()
  })

  it('severalBodies_theChosenOneIsSent', async () => {
    const api = mockApi({ 'GET /api/ai/status': status(), 'GET /api/auth/me/bodies': mom, 'POST /api/outfits/1/ai-preview': picture })
    show(<AiPreviewPanel outfitId={1} />)
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: '내 체형' }), '4')
    await userEvent.click(screen.getByRole('button', { name: 'AI 피팅 미리보기' }))
    expect(screen.getByText(/‘아빠’의 치수/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '피팅하기' }))
    expect(await screen.findByAltText('AI 체형 피팅 결과')).toBeInTheDocument()
    expect(api.bodyOf('POST /api/outfits/1/ai-preview')).toEqual({ bodyId: 4 })
  })

  it('withoutASavedBody_offersMaleAndFemaleAverages_andSendsTheChosenOne', async () => {
    const api = mockApi({ 'GET /api/ai/status': status(), 'GET /api/auth/me/bodies': { status: 200, body: [] }, 'POST /api/outfits/1/ai-preview': picture })
    show(<AiPreviewPanel outfitId={1} />)
    expect(await screen.findByText(/저장된 내 체형이 없어 한국인 평균/)).toBeInTheDocument()
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['평균 남성', '평균 여성'])
    await userEvent.selectOptions(screen.getByRole('combobox', { name: '내 체형' }), 'FEMALE')
    await userEvent.click(screen.getByRole('button', { name: 'AI 피팅 미리보기' }))
    expect(screen.getByText(/키 160cm, 몸무게 57kg/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '피팅하기' }))
    expect(await screen.findByAltText('AI 체형 피팅 결과')).toBeInTheDocument()
    expect(screen.queryByRole('status')).toBeNull()
    expect(api.bodyOf('POST /api/outfits/1/ai-preview')).toEqual({ average: 'FEMALE' })
  })
})
