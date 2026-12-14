import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getToken } from '../../src/api'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { me, mockApi, renderApp } from '../testUtils'
import { figure, type Body } from '../../src/user/body'

const none: Body = { height: null, weight: null, shoulder: null, waist: null, hip: null, leg: null,
  chest: null, arm: null, thigh: null, torso: null, type: null }

const mePage = {
  'GET /api/auth/me': { status: 200, body: me },
  'GET /api/outfits/mine': { status: 200, body: [] },
  'GET /api/outfits/liked': { status: 200, body: [] },
}

describe('figure', () => {
  it('figure_followsTheMeasurements', () => {
    const base = figure(none)
    expect(figure({ ...none, height: 190 }).top).toBeLessThan(base.top)
    expect(figure({ ...none, waist: 100 }).waist).toBeGreaterThan(base.waist)
    expect(figure({ ...none, shoulder: 52 }).shoulder).toBe(52)
    expect(figure({ ...none, weight: 95 }).arm).toBeGreaterThan(base.arm)
    expect(figure({ ...none, leg: 88 }).crotchY).toBeLessThan(base.crotchY)
  })

  it('figure_followsTheExtraMeasurementsAndTheBodyType', () => {
    const base = figure(none)
    expect(figure({ ...none, chest: 120 }).chest).toBeGreaterThan(base.chest)
    expect(figure({ ...none, thigh: 70 }).thigh).toBeGreaterThan(base.thigh)
    expect(figure({ ...none, arm: 70 }).armEndY).toBeGreaterThan(base.armEndY)
    expect(figure({ ...none, torso: 50 }).waistY).toBeGreaterThan(base.waistY)
    expect(figure({ ...none, type: 'MALE' }).shoulder).toBeGreaterThan(figure({ ...none, type: 'FEMALE' }).shoulder)
  })

  it('figure_backLengthAndLegsLongerThanTheBody_keepTheWaistAboveTheCrotch', () => {
    const f = figure({ ...none, height: 150, leg: 81, torso: 60 })
    expect(f.waistY).toBeLessThan(f.crotchY)
    expect(f.hipY).toBeGreaterThan(f.waistY)
    expect(f.hipY).toBeLessThan(f.crotchY)
  })

  it('figure_halfTypedOrExtremeValues_stayInBounds', () => {
    // "1" is what the form holds after the first key of "170"
    const f = figure({ height: 1, weight: 9999, shoulder: 0, waist: 9999, hip: 0, leg: 9999, chest: 0, arm: 9999, thigh: 0, torso: 9999, type: 'MALE' })
    expect(Object.values(f).flatMap((v) => (typeof v === 'number' ? [v] : [v.rx, v.ry])).every(Number.isFinite)).toBe(true)
    expect(f.crotchY).toBeGreaterThan(f.shoulderY)
    expect(f.shoulder).toBe(25)
  })
})

describe('BodySection', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllGlobals())

  const mom = { id: 1, name: '엄마', body: { ...none, height: 160, type: 'FEMALE' as const } }
  const dad = { id: 2, name: '아빠', body: { ...none, height: 178 } }
  const list = (rows: unknown[]) => ({ 'GET /api/auth/me/bodies': { status: 200, body: rows } })

  async function openForm() {
    renderApp('/me')
    const form = within(await screen.findByRole('form', { name: '체형' }))
    await waitFor(() => expect(form.getByLabelText('키 (cm)')).toBeEnabled())
    return form
  }

  it('body_firstOne_isNamedBody1_andIsCreatedWithNullForEmptyFields', async () => {
    const api = mockApi({
      ...mePage,
      ...list([]),
      'POST /api/auth/me/bodies': { status: 201, body: { id: 7, name: '체형1', body: { ...none, waist: 80.5 } } },
    })
    const form = await openForm()
    expect(form.getByLabelText('체형 이름')).toHaveValue('체형1')
    expect(form.queryByRole('button', { name: '체형 삭제' })).toBeNull()
    await userEvent.type(form.getByLabelText('허리둘레 (cm)'), '80.5')
    await userEvent.click(form.getByRole('button', { name: '체형 저장' }))

    expect(await form.findByRole('status')).toHaveTextContent('체형 정보를 저장했습니다')
    expect(api.bodyOf('POST /api/auth/me/bodies')).toEqual({ name: '체형1', body: { ...none, waist: 80.5, type: 'MALE' } })
    expect(form.getByRole('button', { name: '체형1' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('body_switchingShowsThatBody_andSavingUpdatesIt', async () => {
    const api = mockApi({
      ...mePage,
      ...list([mom, dad]),
      'PUT /api/auth/me/bodies/2': { status: 200, body: { ...dad, name: '아버지' } },
    })
    const form = await openForm()
    expect(form.getByLabelText('키 (cm)')).toHaveValue('160')
    expect(form.getByRole('radio', { name: '여성형' })).toBeChecked()

    await userEvent.click(form.getByRole('button', { name: '아빠' }))
    expect(form.getByLabelText('키 (cm)')).toHaveValue('178')
    // stored without a type: shown as the first one, and there is no "none" choice
    expect(form.getByRole('radio', { name: '남성형' })).toBeChecked()
    expect(form.queryByRole('radio', { name: '선택 안 함' })).toBeNull()
    await userEvent.clear(form.getByLabelText('체형 이름'))
    await userEvent.type(form.getByLabelText('체형 이름'), '아버지')
    await userEvent.click(form.getByRole('button', { name: '체형 저장' }))

    expect(await form.findByRole('button', { name: '아버지' })).toBeInTheDocument()
    expect(api.bodyOf('PUT /api/auth/me/bodies/2')).toEqual({ name: '아버지', body: { ...dad.body, type: 'MALE' } })
  })

  it('body_delete_asksFirst', async () => {
    const api = mockApi({ ...mePage, ...list([mom, dad]), 'DELETE /api/auth/me/bodies/1': { status: 204 } })
    const form = await openForm()
    await userEvent.click(form.getByRole('button', { name: '체형 삭제' }))
    await userEvent.click(form.getByRole('button', { name: '취소' }))
    expect(api.called('DELETE /api/auth/me/bodies/1')).toHaveLength(0)

    await userEvent.click(form.getByRole('button', { name: '체형 삭제' }))
    await userEvent.click(form.getByRole('button', { name: '삭제하기' }))
    await waitFor(() => expect(form.queryByRole('button', { name: '엄마' })).toBeNull())
    expect(form.getByLabelText('체형 이름')).toHaveValue('아빠')
  })

  it('body_five_cannotAddMore', async () => {
    mockApi({ ...mePage, ...list([1, 2, 3, 4, 5].map((id) => ({ id, name: `체형${id}`, body: none }))) })
    const form = await openForm()
    expect(form.getByRole('button', { name: '+ 새 체형' })).toBeDisabled()
  })

  it('body_typing_redrawsTheSilhouette_andTypeAndColorToggle', async () => {
    mockApi({ ...mePage, ...list([]) })
    const form = await openForm()
    const drawing = form.getByRole('img', { name: '입력한 치수로 그린 체형' })
    let before = drawing.innerHTML
    await userEvent.type(form.getByLabelText('어깨너비 (cm)'), '55')
    expect(drawing.innerHTML).not.toBe(before)
    before = drawing.innerHTML
    await userEvent.click(form.getByRole('radio', { name: '여성형' }))
    expect(drawing.innerHTML).not.toBe(before)
    expect(form.queryByRole('button', { name: '흰색' })).toBeNull()
  })

  it('body_serverRefuses_showsItsMessage_andStaysLoggedIn', async () => {
    mockApi({
      ...mePage,
      ...list([]),
      'POST /api/auth/me/bodies': { status: 400, body: { code: 'VALIDATION', message: '키 값은 100~220cm 사이여야 합니다.' } },
    })
    const form = await openForm()
    await userEvent.type(form.getByLabelText('키 (cm)'), '50')
    await userEvent.click(form.getByRole('button', { name: '체형 저장' }))

    expect(await form.findByRole('alert')).toHaveTextContent('키 값은 100~220cm 사이여야 합니다.')
    expect(getToken()).toBe('tok')
  })
})
