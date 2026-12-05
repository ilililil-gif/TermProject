import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { CatalogItem } from '../api/types'
import { render } from '@testing-library/react'
import { MemoryRouter, useNavigate } from 'react-router-dom'
import App from '../App'
import { me, mockApi, outfit, renderApp, serverItem } from '../testUtils'

function BackButton() {
  const navigate = useNavigate()
  return <button onClick={() => navigate(-1)}>뒤로</button>
}

vi.mock('../lib/cutout', () => ({ getCutout: async (i: { imageUrl: string }) => ({ url: 'cut:' + i.imageUrl, removed: true }) }))

const topProduct: CatalogItem = {
  id: 'n1',
  category: 'TOP',
  title: '흰 티셔츠',
  imageUrl: 'https://shop.pstatic.net/t.jpg',
  linkUrl: 'https://shop.example/t',
  price: 19000,
  preCut: false,
  source: 'naver',
}

const base = {
  'GET /api/auth/me': { status: 200, body: me },
  'GET /api/catalog/search': { status: 200, body: [topProduct] },
}

async function pickTop() {
  await userEvent.click(await screen.findByRole('button', { name: '흰 티셔츠 선택' }))
  await screen.findByTestId('item-TOP')
}

describe('OutfitEditorPage', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('editor_save_postsItemsWithPlacement', async () => {
    const api = mockApi({
      ...base,
      'POST /api/outfits': { status: 201, body: outfit({ id: 7, title: '내 코디' }) },
    })
    renderApp('/editor')
    await pickTop()
    // select the item and change its size so the payload differs from the default placement
    fireEvent.pointerDown(screen.getByTestId('item-TOP'), { clientX: 0, clientY: 0, pointerId: 1 })
    fireEvent.change(screen.getByLabelText('크기'), { target: { value: '1.5' } })
    await userEvent.type(screen.getByLabelText('제목'), '내 코디')
    await userEvent.click(screen.getByRole('button', { name: '저장' }))
    await waitFor(() => expect(api.called('POST /api/outfits')).toHaveLength(1))
    expect(api.bodyOf('POST /api/outfits')).toEqual({
      title: '내 코디',
      items: [
        {
          category: 'TOP',
          title: '흰 티셔츠',
          imageUrl: 'https://shop.pstatic.net/t.jpg',
          linkUrl: 'https://shop.example/t',
          price: 19000,
          x: 0.5,
          y: 0.3,
          scale: 1.5,
        },
      ],
    })
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/editor/7'))
  })

  it('editor_aiPreview_disabledUntilSaved_thenEnabled', async () => {
    mockApi({
      ...base,
      'GET /api/ai/status': { status: 200, body: { enabled: true, dailyLimit: 5, remainingToday: 5 } },
      'POST /api/outfits': { status: 201, body: outfit({ id: 7, title: 'x' }) },
    })
    renderApp('/editor')
    expect(await screen.findByText('저장한 뒤에 사용할 수 있습니다')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'AI 합성 미리보기' })).toBeDisabled()
    await userEvent.type(screen.getByLabelText('제목'), 'x')
    await userEvent.click(screen.getByRole('button', { name: '저장' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'AI 합성 미리보기' })).toBeEnabled())
  })

  it('editor_pickSameCategoryTwice_replacesItem', async () => {
    mockApi(base)
    renderApp('/editor')
    await pickTop()
    await userEvent.click(screen.getByRole('button', { name: '흰 티셔츠 선택' }))
    await waitFor(() => expect(screen.getAllByTestId('item-TOP')).toHaveLength(1))
  })

  it('editor_publishWithoutItems_showsServerMessage', async () => {
    mockApi({
      ...base,
      'POST /api/outfits': { status: 201, body: outfit({ id: 7, title: 'x' }) },
      'POST /api/outfits/7/publish': {
        status: 409,
        body: { code: 'INVALID_STATE', message: '옷이 없는 코디는 공개할 수 없습니다' },
      },
    })
    renderApp('/editor')
    await userEvent.type(await screen.findByLabelText('제목'), 'x')
    await userEvent.click(screen.getByRole('button', { name: '공개' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('옷이 없는 코디는 공개할 수 없습니다')
  })

  it('editor_loadsExistingDraft', async () => {
    mockApi({
      ...base,
      'GET /api/outfits/5': {
        status: 200,
        body: outfit({ id: 5, title: '저장된 코디', items: [serverItem('TOP', { x: 0.4 }), serverItem('BOTTOM')] }),
      },
    })
    renderApp('/editor/5')
    expect(await screen.findByDisplayValue('저장된 코디')).toBeInTheDocument()
    expect(await screen.findByTestId('item-TOP')).toHaveAttribute('src', 'cut:https://shop.pstatic.net/TOP.jpg')
    expect(screen.getByTestId('item-BOTTOM')).toBeInTheDocument()
  })

  it('editor_nonDraft_isReadOnlyWithMessage', async () => {
    mockApi({
      ...base,
      'GET /api/outfits/5': { status: 200, body: outfit({ id: 5, title: '공개됨', status: 'PUBLISHED' }) },
    })
    renderApp('/editor/5')
    expect(await screen.findByText('초안 상태의 코디만 수정할 수 있습니다')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '저장' })).toBeNull()
  })

  it('editorDraft_restoredAfterReLogin', async () => {
    const api = mockApi({
      ...base,
      'POST /api/outfits': { status: 401, body: { code: 'UNAUTHORIZED', message: '로그인이 필요합니다' } },
      'POST /api/auth/login': { status: 200, body: { token: 'fresh', user: me } },
    })
    renderApp('/editor')
    await pickTop()
    await userEvent.type(screen.getByLabelText('제목'), '복원될 코디')
    await userEvent.click(screen.getByRole('button', { name: '저장' }))

    // the token expired: we are sent to the login page and nothing was typed there yet
    await screen.findByRole('button', { name: '로그인' })
    expect(screen.getByTestId('location')).toHaveTextContent('/login?returnTo=%2Feditor')
    expect(api.called('POST /api/outfits')).toHaveLength(1)

    await userEvent.type(screen.getByLabelText('아이디'), 'user1')
    await userEvent.type(screen.getByLabelText('비밀번호'), 'password1!')
    await userEvent.click(screen.getByRole('button', { name: '로그인' }))

    expect(await screen.findByDisplayValue('복원될 코디')).toBeInTheDocument()
    expect(await screen.findByTestId('item-TOP')).toBeInTheDocument()
  })

  it('editor_validationError_showsMessageAndDoesNotRestoreLater', async () => {
    mockApi({
      ...base,
      'POST /api/outfits': { status: 400, body: { code: 'VALIDATION', message: 'title: 필수' } },
    })
    renderApp('/editor')
    await userEvent.click(await screen.findByRole('button', { name: '저장' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('title: 필수')
    expect(sessionStorage.length).toBe(0)
  })

  it('editorDraft_keptWhenTokenExpiresDuringCatalogSearch', async () => {
    let searches = 0
    mockApi({
      ...base,
      'GET /api/catalog/search': () =>
        ++searches === 2
          ? { status: 401, body: { code: 'UNAUTHORIZED', message: '로그인이 필요합니다' } }
          : { status: 200, body: [topProduct] },
      'POST /api/auth/login': { status: 200, body: { token: 'fresh', user: me } },
    })
    renderApp('/editor')
    await pickTop()
    await userEvent.type(screen.getByLabelText('제목'), '검색 중 만료')
    await userEvent.click(screen.getByRole('tab', { name: '하의' })) // second search -> 401

    await screen.findByRole('button', { name: '로그인' })
    await userEvent.type(screen.getByLabelText('아이디'), 'user1')
    await userEvent.type(screen.getByLabelText('비밀번호'), 'password1!')
    await userEvent.click(screen.getByRole('button', { name: '로그인' }))

    expect(await screen.findByDisplayValue('검색 중 만료')).toBeInTheDocument()
    expect(await screen.findByTestId('item-TOP')).toBeInTheDocument()
  })

  it('editor_backToJustCreatedOutfit_reloadsItInsteadOfShowingBlank', async () => {
    mockApi({
      ...base,
      'POST /api/outfits': { status: 201, body: outfit({ id: 7, title: '첫 코디' }) },
      'GET /api/outfits/7': { status: 200, body: outfit({ id: 7, title: '첫 코디' }) },
    })
    localStorage.setItem('token', 'tok')
    render(
      <MemoryRouter initialEntries={['/editor']}>
        <BackButton />
        <App />
      </MemoryRouter>,
    )
    await userEvent.type(await screen.findByLabelText('제목'), '첫 코디')
    await userEvent.click(screen.getByRole('button', { name: '저장' }))
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/editor/7'))

    await userEvent.click(screen.getByRole('link', { name: '새 코디' }))
    await waitFor(() => expect(screen.getByLabelText('제목')).toHaveValue(''))

    await userEvent.click(screen.getByRole('button', { name: '뒤로' }))
    expect(await screen.findByDisplayValue('첫 코디')).toBeInTheDocument()
  })
})
