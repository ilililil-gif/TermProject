import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setToken } from '../../src/api'
import { render, screen, waitFor } from '@testing-library/react'
import type { CatalogItem } from '../../src/api'
import { MemoryRouter, useNavigate } from 'react-router-dom'
import { me, mockApi, outfit, renderApp, serverItem } from '../testUtils'
import userEvent from '@testing-library/user-event'
import App from '../../src/App'
import { draftStore } from '../../src/outfit/outfit'

function BackButton() {
  const navigate = useNavigate()
  return <button onClick={() => navigate(-1)}>뒤로</button>
}

const topProduct: CatalogItem = {
  id: 'n1',
  category: 'TOP',
  title: '흰 티셔츠',
  imageUrl: 'https://shop.pstatic.net/t.jpg',
  linkUrl: 'https://shop.example/t',
  price: 19000,
  source: 'demo',
}

const base = {
  'GET /api/auth/me': { status: 200, body: me },
  'GET /api/catalog/items': { status: 200, body: [topProduct] },
}

async function pickTop() {
  await userEvent.click(await screen.findByRole('button', { name: '흰 티셔츠 선택' }))
  await screen.findByRole('button', { name: '상의 삭제' })
}

describe('OutfitEditorPage', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  afterEach(() => vi.unstubAllGlobals())

  const leave = () => userEvent.click(screen.getByRole('link', { name: '공개 코디' }))

  it('editor_leavingWithOnlyAPickedItem_savesATemporaryOne', async () => {
    const api = mockApi({ ...base, 'POST /api/outfits': { status: 201, body: outfit({ id: 7 }) } })
    renderApp('/editor')
    await pickTop()
    await leave()
    await waitFor(() => expect(api.called('POST /api/outfits')).toHaveLength(1))
    expect(api.bodyOf('POST /api/outfits')).toMatchObject({ title: '제목 없음', items: [{ category: 'TOP' }] })
    expect(draftStore.load('editor:new')).toBeNull()
  })

  it('editor_closingThePage_savesOnce', async () => {
    const api = mockApi({ ...base, 'POST /api/outfits': { status: 201, body: outfit({ id: 7 }) } })
    renderApp('/editor')
    await userEvent.type(await screen.findByLabelText('제목'), '나들이')
    window.dispatchEvent(new Event('pagehide'))
    await leave()
    await waitFor(() => expect(api.called('POST /api/outfits')).toHaveLength(1))
    expect(api.bodyOf('POST /api/outfits')).toMatchObject({ title: '나들이' })
  })

  it('editor_leavingWithoutAnyChange_savesNothing', async () => {
    const api = mockApi({ ...base, 'GET /api/outfits/7': { status: 200, body: outfit({ id: 7, items: [serverItem('TOP')] }) } })
    renderApp('/editor/7')
    await screen.findByRole('button', { name: '상의 삭제' })
    await leave()
    expect(api.called('PUT /api/outfits/7')).toHaveLength(0)
    expect(api.called('POST /api/outfits')).toHaveLength(0)
  })

  it('editor_accessories_addUp_andAreRemovedOneByOne', async () => {
    const piece = (id: string, title: string): CatalogItem => ({ ...topProduct, id, title, category: 'ACCESSORY', imageUrl: `https://shop.pstatic.net/${id}.jpg` })
    mockApi({ ...base, 'GET /api/catalog/items': { status: 200, body: [piece('hat', '모자'), piece('bag', '가방')] } })
    renderApp('/editor')
    await userEvent.click(await screen.findByRole('tab', { name: '악세서리' }))
    await userEvent.click(await screen.findByRole('button', { name: '모자 선택' }))
    await userEvent.click(screen.getByRole('button', { name: '가방 선택' }))
    await userEvent.click(screen.getByRole('button', { name: '악세서리 모자 삭제' }))
    expect(screen.getByRole('button', { name: '악세서리 가방 삭제' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '악세서리 모자 삭제' })).toBeNull()
  })

  it('editor_hasNoMannequin_andShowsPickedClothesAsPhotos', async () => {
    mockApi(base)
    renderApp('/editor')
    expect(await screen.findByText('0원')).toBeInTheDocument()

    await pickTop()
    expect(screen.queryByAltText('마네킹')).toBeNull()
    expect(screen.getByRole('img', { name: '흰 티셔츠' })).toHaveAttribute('src', 'https://shop.pstatic.net/t.jpg')
    expect(screen.queryByText(/상의, 하의, 신발을 골라 보세요/)).toBeNull()
  })

  it('editor_save_postsItemsWithDefaultPlacement', async () => {
    const api = mockApi({
      ...base,
      'POST /api/outfits': { status: 201, body: outfit({ id: 7, title: '내 코디' }) },
    })
    renderApp('/editor')
    await pickTop()
    await userEvent.type(screen.getByLabelText('제목'), '내 코디')
    await userEvent.click(screen.getByRole('button', { name: '임시저장' }))
    await waitFor(() => expect(api.called('POST /api/outfits')).toHaveLength(1))
    expect(api.bodyOf('POST /api/outfits')).toEqual({
      title: '내 코디', seasons: [], styles: [], genders: [],
      items: [
        {
          category: 'TOP',
          title: '흰 티셔츠',
          imageUrl: 'https://shop.pstatic.net/t.jpg',
          linkUrl: 'https://shop.example/t',
          price: 19000,
          x: 0.5,
          y: 0.3,
          scale: 1,
        },
      ],
    })
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/editor/7'))
    expect(await screen.findByRole('status')).toHaveTextContent('저장했습니다')
    await userEvent.type(screen.getByLabelText('제목'), '!')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('editor_hasNoAiPreview', async () => {
    mockApi(base)
    renderApp('/editor')
    await pickTop()
    expect(screen.queryByRole('button', { name: 'AI 피팅 미리보기' })).toBeNull()
  })

  it('editor_pickSameCategoryTwice_replacesItem', async () => {
    mockApi(base)
    renderApp('/editor')
    await pickTop()
    await userEvent.click(screen.getByRole('button', { name: '흰 티셔츠 선택' }))
    await waitFor(() => expect(screen.getAllByRole('button', { name: '상의 삭제' })).toHaveLength(1))
  })

  it('editor_saveWithoutItems_showsServerMessage_andStaysEditable', async () => {
    mockApi({
      ...base,
      'POST /api/outfits': { status: 201, body: outfit({ id: 7, title: 'x' }) },
      'POST /api/outfits/7/keep-private': {
        status: 409,
        body: { code: 'INVALID_STATE', message: '저장하려면 제목과 옷이 1벌 이상 필요합니다.' },
      },
    })
    renderApp('/editor')
    await userEvent.type(await screen.findByLabelText('제목'), 'x')
    await userEvent.click(screen.getByRole('button', { name: '저장' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('옷이 1벌 이상')
    expect(screen.getByRole('button', { name: '공개' })).toBeDisabled()
    expect(screen.getByLabelText('제목')).toBeEnabled()
  })

  it('editor_visibility_isPrivateByDefault_andSwitchableOnlyAfterSaving', async () => {
    const api = mockApi({
      ...base,
      'POST /api/outfits': { status: 201, body: outfit({ id: 7, title: 'x' }) },
      'POST /api/outfits/7/keep-private': { status: 200, body: outfit({ id: 7, status: 'HIDDEN' }) },
      'POST /api/outfits/7/unhide': { status: 200, body: outfit({ id: 7, status: 'PUBLISHED' }) },
      'POST /api/outfits/7/hide': { status: 200, body: outfit({ id: 7, status: 'HIDDEN' }) },
    })
    renderApp('/editor')
    await userEvent.type(await screen.findByLabelText('제목'), 'x')
    const privateButton = screen.getByRole('button', { name: '비공개' })
    const publicButton = screen.getByRole('button', { name: '공개' })
    expect(privateButton).toHaveAttribute('aria-pressed', 'true')
    expect(privateButton).toBeDisabled()
    expect(publicButton).toBeDisabled()

    await userEvent.click(screen.getByRole('button', { name: '저장' }))
    expect(await screen.findByRole('status')).toHaveTextContent('비공개로 저장했습니다')
    expect(api.called('POST /api/outfits/7/keep-private')).toHaveLength(1)
    expect(screen.getByLabelText('제목')).toBeDisabled()

    await userEvent.click(screen.getByRole('button', { name: '공개' }))
    await waitFor(() => expect(screen.getByRole('button', { name: '공개' })).toHaveAttribute('aria-pressed', 'true'))
    await userEvent.click(screen.getByRole('button', { name: '비공개' }))
    await waitFor(() => expect(api.called('POST /api/outfits/7/hide')).toHaveLength(1))
    expect(api.called('POST /api/outfits/7/unhide')).toHaveLength(1)
  })

  it('editor_typingAPrice_changesTheTotalAtOnce', async () => {
    const api = mockApi({ ...base, 'POST /api/outfits': { status: 201, body: outfit({ id: 7 }) } })
    renderApp('/editor')
    await pickTop()
    const price = screen.getByRole('textbox', { name: '상의 가격' })
    await userEvent.clear(price)
    expect(screen.getByText('0원')).toBeInTheDocument()
    await userEvent.type(price, '25000')
    expect(price).toHaveValue('25,000')
    expect(screen.getByText('25,000원', { selector: 'strong' })).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('제목'), '가격')
    await userEvent.click(screen.getByRole('button', { name: '임시저장' }))
    await waitFor(() => expect(api.bodyOf('POST /api/outfits')).toMatchObject({ items: [{ price: 25000 }] }))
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
    expect(await screen.findByRole('button', { name: '상의 삭제' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '하의 삭제' })).toBeInTheDocument()
  })

  it('editor_copiedDraft_canBeSavedButNotPublished', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: me },
      'GET /api/outfits/5': { status: 200, body: outfit({ id: 5, title: '(복사) 남의 코디', copied: true }) },
    })
    renderApp('/editor/5')
    expect(await screen.findByText('가져온 코디는 복사로 저장되며 공개할 수 없습니다')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '저장' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '공개' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^성별/ })).toBeDisabled()
  })

  it('editor_nonDraft_isReadOnlyWithMessage', async () => {
    mockApi({
      ...base,
      'GET /api/outfits/5': { status: 200, body: outfit({ id: 5, title: '공개됨', status: 'PUBLISHED' }) },
    })
    renderApp('/editor/5')
    expect(await screen.findByText('임시저장 상태의 코디만 수정할 수 있습니다')).toBeInTheDocument()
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
    await userEvent.click(screen.getByRole('button', { name: '임시저장' }))

    // the token expired: we are sent to the login page and nothing was typed there yet
    await screen.findByRole('button', { name: '로그인' })
    expect(screen.getByTestId('location')).toHaveTextContent('/login?returnTo=%2Feditor')
    expect(api.called('POST /api/outfits')).toHaveLength(1)

    await userEvent.type(screen.getByLabelText('아이디'), 'user1')
    await userEvent.type(screen.getByLabelText('비밀번호'), 'password1!')
    await userEvent.click(screen.getByRole('button', { name: '로그인' }))

    expect(await screen.findByDisplayValue('복원될 코디')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: '상의 삭제' })).toBeInTheDocument()
  })

  it('editorDraft_keptWhenSaveFailsWithServerError', async () => {
    mockApi({
      ...base,
      'POST /api/outfits': { status: 500, body: { code: 'INTERNAL', message: '서버 오류' } },
    })
    renderApp('/editor')
    await pickTop()
    await userEvent.type(screen.getByLabelText('제목'), '날아가면 안 됨')
    await userEvent.click(screen.getByRole('button', { name: '임시저장' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('서버 오류')
    expect(draftStore.load('editor:new')?.title).toBe('날아가면 안 됨')
  })

  it('editor_publishedOutfit_ignoresStaleDraft', async () => {
    draftStore.save('editor:5', { title: '옛 초안', items: [] })
    mockApi({
      ...base,
      'GET /api/outfits/5': { status: 200, body: outfit({ id: 5, title: '공개됨', status: 'PUBLISHED' }) },
    })
    renderApp('/editor/5')
    expect(await screen.findByDisplayValue('공개됨')).toBeInTheDocument()
    expect(draftStore.load('editor:5')).toBeNull()
  })

  it('editor_validationError_showsMessage', async () => {
    mockApi({
      ...base,
      'POST /api/outfits': { status: 400, body: { code: 'VALIDATION', message: 'title: 필수' } },
    })
    renderApp('/editor')
    await userEvent.click(await screen.findByRole('button', { name: '임시저장' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('title: 필수')
    expect(sessionStorage.length).toBe(0)
  })

  it('editor_backToJustCreatedOutfit_reloadsItInsteadOfShowingBlank', async () => {
    mockApi({
      ...base,
      'POST /api/outfits': { status: 201, body: outfit({ id: 7, title: '첫 코디' }) },
      'GET /api/outfits/7': { status: 200, body: outfit({ id: 7, title: '첫 코디' }) },
    })
    setToken('tok')
    render(
      <MemoryRouter initialEntries={['/editor']}>
        <BackButton />
        <App />
      </MemoryRouter>,
    )
    await userEvent.type(await screen.findByLabelText('제목'), '첫 코디')
    await userEvent.click(screen.getByRole('button', { name: '임시저장' }))
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/editor/7'))

    await userEvent.click(screen.getByRole('button', { name: '멋쟁이' }))
    await userEvent.click(screen.getByRole('link', { name: '코디 만들기' }))
    await waitFor(() => expect(screen.getByLabelText('제목')).toHaveValue(''))

    await userEvent.click(screen.getByRole('button', { name: '뒤로' }))
    expect(await screen.findByDisplayValue('첫 코디')).toBeInTheDocument()
  })
})
