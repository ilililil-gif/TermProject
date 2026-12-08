import { useEffect, useState } from 'react'
import { api, ApiError, messageOf, type AiPreviewResult, type AiStatus } from '../api'
import { hasAnything, type Figure } from '../user/body'

interface Props {
  /** The saved outfit to preview; the AI works from what is stored on the server, so it must be saved first. */
  outfitId: number | null
  /** Changes whenever the outfit is saved again, so a picture made from older contents is never shown. */
  savedVersion?: number
}

/** Pictures already paid for, kept while the page stays open: looking at the same saved outfit again costs nothing. */
const made = new Map<string, string>()

/** For tests: forget every picture made so far. */
export function forgetPictures() {
  made.clear()
}

/** Optional realistic picture made by an AI model on the server. Failing or being switched off never blocks editing the outfit. */
export default function AiPreviewPanel({ outfitId, savedVersion = 0 }: Props) {
  const [status, setStatus] = useState<AiStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [confirming, setConfirming] = useState(false)
  // The user's saved bodies that have something in them (empty if none, or they could not be read).
  const [figures, setFigures] = useState<Figure[]>([])
  // The chosen body's id; null is the mannequin.
  const [bodyId, setBodyId] = useState<number | null>(null)
  const [color, setColor] = useState<'black' | 'white'>('white')
  const figure = figures.find((f) => f.id === bodyId) ?? null
  // A picture of a figure also depends on the colour and the numbers it was made from.
  const cacheKey = `${outfitId}:${savedVersion}` + (figure ? `:${figure.id}:${color}:${JSON.stringify(figure.body)}` : '')
  const [image, setImage] = useState<string | null>(() => made.get(cacheKey) ?? null)

  // A different outfit or a newer save: show what was already made for it, or nothing.
  useEffect(() => {
    setImage(made.get(cacheKey) ?? null)
    setConfirming(false)
    setSaved(false)
  }, [cacheKey])

  useEffect(() => {
    let cancelled = false
    api<AiStatus>('/api/ai/status')
      .then((s) => !cancelled && setStatus(s))
      // A failing status call only leaves the button disabled; it must not show an error of its own.
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    api<Figure[]>('/api/auth/me/bodies')
      .then((rows) => !cancelled && setFigures(rows.filter((f) => hasAnything(f.body))))
      // Like the status call: without it only the option stays off.
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const enabled = status?.enabled === true
  const remaining = status?.remainingToday ?? 0
  const canClick = enabled && outfitId !== null && remaining > 0 && !busy

  async function run() {
    if (outfitId === null) return
    setError(null)
    setConfirming(false)
    setSaved(false)
    setBusy(true)
    try {
      const result = await api<AiPreviewResult>(`/api/outfits/${outfitId}/ai-preview`, {
        method: 'POST',
        json: figure ? { bodyId: figure.id, color } : {},
      })
      const picture = `data:${result.mimeType};base64,${result.imageBase64}`
      made.set(cacheKey, picture)
      setImage(picture)
      setSaved(result.saved)
      setStatus((s) => (s ? { ...s, remainingToday: result.remainingToday } : s))
    } catch (e) {
      setError(messageOf(e))
      if (e instanceof ApiError && e.status === 429) setStatus((s) => (s ? { ...s, remainingToday: 0 } : s))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="ai-preview">
      <h3>AI 합성</h3>
      {enabled && (
        <fieldset className="ai-body" disabled={busy}>
          <label>
            입혀 볼 모습
            <select
              value={figure?.id ?? ''}
              onChange={(e) => {
                setBodyId(e.target.value === '' ? null : Number(e.target.value))
                setError(null)
              }}
            >
              <option value="">마네킹</option>
              {figures.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} 체형
                </option>
              ))}
            </select>
          </label>
          {figures.length === 0 && <p>내 정보에서 체형을 저장하면 그 체형에도 입혀 볼 수 있습니다</p>}
          {figure && (
            <div role="radiogroup" aria-label="사람 모양 색">
              {(['white', 'black'] as const).map((c) => (
                <label key={c}>
                  <input type="radio" name="ai-color" checked={color === c} onChange={() => setColor(c)} />
                  {c === 'white' ? '흰색' : '검정'}
                </label>
              ))}
            </div>
          )}
        </fieldset>
      )}
      <button disabled={!canClick} onClick={() => setConfirming(true)}>
        {image ? '다시 합성하기' : 'AI 합성 미리보기'}
      </button>
      {confirming && (
        <div role="group" aria-label="AI 합성 확인">
          <p>합성할 때마다 요금이 발생합니다. 오늘 {remaining}회 남았어요. 진행할까요?</p>
          {figure && <p>‘{figure.name}’ 체형의 치수·체형 기준이 Google(Gemini)로 전송됩니다(이름은 보내지 않습니다).</p>}
          {figure && <p>만든 사진은 ‘착용 사진’에 저장되며 나만 볼 수 있습니다.</p>}
          <button onClick={() => void run()}>합성하기</button>
          <button onClick={() => setConfirming(false)}>취소</button>
        </div>
      )}
      {status && !enabled && <p>AI 합성은 이 서버에서 사용할 수 없습니다</p>}
      {enabled && outfitId === null && <p>저장한 뒤에 사용할 수 있습니다</p>}
      {enabled && <p>오늘 {remaining}회 남음</p>}
      {busy && <p>AI가 합성 중입니다… (최대 1분)</p>}
      {error && <p role="alert">{error} 코디 편집은 그대로 사용할 수 있습니다.</p>}
      {saved && (
        <p role="status">
          착용 사진에 저장했습니다. <a href="/pictures">보러 가기</a>
        </p>
      )}
      {image && <img src={image} alt="AI 합성 결과" className="ai-result" />}
    </section>
  )
}
