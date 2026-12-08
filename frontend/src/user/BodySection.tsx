import { useEffect, useState, type FormEvent } from 'react'
import { api, messageOf } from '../api'
import { BODY_FIELDS, MAX_FIGURES, type Body, type BodyKey, type BodyType, type Figure } from './body'
import Silhouette from './Silhouette'

type Typed = Record<BodyKey, string>

const BLANK = Object.fromEntries(BODY_FIELDS.map((f) => [f.key, ''])) as Typed

const TYPES: { value: BodyType | null; label: string }[] = [
  { value: 'MALE', label: '남성형' },
  { value: 'FEMALE', label: '여성형' },
  { value: null, label: '선택 안 함' },
]

const toTyped = (body: Body): Typed =>
  Object.fromEntries(BODY_FIELDS.map((f) => [f.key, body[f.key] == null ? '' : String(body[f.key])])) as Typed

/** Empty or not a number counts as "not entered". */
const toBody = (typed: Typed, type: BodyType | null): Body => ({
  ...(Object.fromEntries(
    BODY_FIELDS.map((f) => {
      const text = typed[f.key].trim()
      const n = Number(text)
      return [f.key, text !== '' && Number.isFinite(n) ? n : null]
    }),
  ) as Record<BodyKey, number | null>),
  type,
})

/**
 * Up to five named bodies and the figure the chosen one draws. The figure follows the typing; saving stores the numbers.
 * The form edits one body at a time, and switching to another drops what was not saved.
 */
export default function BodySection() {
  // null until the stored bodies have arrived: nothing may be saved before that.
  const [figures, setFigures] = useState<Figure[] | null>(null)
  // The body being edited; null is a new one that is not stored yet.
  const [selected, setSelected] = useState<number | null>(null)
  const [name, setName] = useState('')
  const [typed, setTyped] = useState<Typed>(BLANK)
  const [type, setType] = useState<BodyType | null>(null)
  const [color, setColor] = useState<'black' | 'white'>('black')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const ready = figures !== null

  /** Puts one stored body into the form, or an empty form for a new one. */
  function open(figure: Figure | null, newName = '') {
    setSelected(figure?.id ?? null)
    setName(figure?.name ?? newName)
    setTyped(figure ? toTyped(figure.body) : BLANK)
    setType(figure?.body.type ?? null)
    setError(null)
    setNotice(null)
    setAsking(false)
  }

  useEffect(() => {
    let cancelled = false
    api<Figure[]>('/api/auth/me/bodies')
      .then((rows) => {
        if (cancelled) return
        setFigures(rows)
        open(rows[0] ?? null, '나')
      })
      .catch((e) => !cancelled && setError(messageOf(e)))
    return () => {
      cancelled = true
    }
  }, [])

  function edited() {
    setNotice(null)
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!figures) return
    setError(null)
    setNotice(null)
    if (name.trim() === '') {
      setError('체형 이름을 입력하세요')
      return
    }
    const wrong = BODY_FIELDS.find((f) => typed[f.key].trim() !== '' && !Number.isFinite(Number(typed[f.key])))
    if (wrong) {
      setError(`${wrong.label}에는 숫자만 입력하세요`)
      return
    }
    setBusy(true)
    try {
      const json = { name: name.trim(), body: toBody(typed, type) }
      const stored =
        selected === null
          ? await api<Figure>('/api/auth/me/bodies', { method: 'POST', json })
          : await api<Figure>(`/api/auth/me/bodies/${selected}`, { method: 'PUT', json })
      setFigures(selected === null ? [...figures, stored] : figures.map((f) => (f.id === stored.id ? stored : f)))
      open(stored)
      setNotice('체형 정보를 저장했습니다')
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!figures || selected === null) return
    setBusy(true)
    try {
      await api(`/api/auth/me/bodies/${selected}`, { method: 'DELETE' })
      const rest = figures.filter((f) => f.id !== selected)
      setFigures(rest)
      open(rest[0] ?? null, '나')
      setNotice('체형을 삭제했습니다')
    } catch (err) {
      setAsking(false)
      setError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  const full = (figures?.length ?? 0) >= MAX_FIGURES

  return (
    <form onSubmit={save} aria-label="체형" className="body-section">
      <h3>체형</h3>
      <p className="hint">
        가족이나 친구 것까지 {MAX_FIGURES}개 저장할 수 있습니다. 치수는 모두 선택 입력이고, 비운 칸은 평균 비율로 그립니다. 나만 볼 수
        있고 탈퇴하면 함께 삭제됩니다.
      </p>
      <div className="body-picker" role="group" aria-label="저장한 체형">
        {figures?.map((f) => (
          <button type="button" key={f.id} aria-pressed={selected === f.id} disabled={busy} onClick={() => open(f)}>
            {f.name}
          </button>
        ))}
        <button type="button" aria-pressed={ready && selected === null} disabled={!ready || busy || full} onClick={() => open(null)}>
          + 새 체형
        </button>
        {full && <span>{MAX_FIGURES}개를 모두 사용했습니다</span>}
      </div>
      <label className="body-name">
        체형 이름
        <input
          value={name}
          maxLength={20}
          placeholder="예: 나, 엄마, 친구"
          disabled={!ready}
          onChange={(e) => {
            setName(e.target.value)
            edited()
          }}
        />
      </label>
      <fieldset className="body-type" disabled={!ready}>
        <legend>체형 기준</legend>
        {TYPES.map((t) => (
          <label key={t.label}>
            <input
              type="radio"
              name="body-type"
              checked={type === t.value}
              onChange={() => {
                setType(t.value)
                edited()
              }}
            />
            {t.label}
          </label>
        ))}
      </fieldset>
      <div className="body-layout">
        <div className="body-fields">
          {BODY_FIELDS.map((f) => (
            <label key={f.key}>
              {f.label} ({f.unit})
              <input
                inputMode="decimal"
                value={typed[f.key]}
                disabled={!ready}
                onChange={(e) => {
                  setTyped((prev) => ({ ...prev, [f.key]: e.target.value }))
                  edited()
                }}
              />
            </label>
          ))}
        </div>
        <div className="body-preview">
          <Silhouette body={toBody(typed, type)} color={color} />
          <div role="group" aria-label="실루엣 색">
            <button type="button" aria-pressed={color === 'black'} onClick={() => setColor('black')}>
              검정
            </button>
            <button type="button" aria-pressed={color === 'white'} onClick={() => setColor('white')}>
              흰색
            </button>
          </div>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {asking ? (
        <div className="body-actions" role="group" aria-label="체형 삭제 확인">
          <span>이 체형을 삭제할까요?</span>
          <button type="button" className="danger" disabled={busy} onClick={() => void remove()}>
            삭제하기
          </button>
          <button type="button" onClick={() => setAsking(false)}>
            취소
          </button>
        </div>
      ) : (
        <div className="body-actions">
          <button type="submit" disabled={!ready || busy}>
            체형 저장
          </button>
          {selected !== null && (
            <button type="button" disabled={busy} onClick={() => setAsking(true)}>
              이 체형 삭제
            </button>
          )}
        </div>
      )}
    </form>
  )
}
