import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, ApiError, messageOf, type AiPreviewResult, type AiStatus } from '../api'
import type { Figure } from '../user/body'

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
  const [confirming, setConfirming] = useState(false)
  const [saved, setSaved] = useState(false)
  // The user's saved bodies; undefined while loading. The mannequin is shaped like the chosen one (the first at start).
  const [figures, setFigures] = useState<Figure[] | undefined>(undefined)
  // A saved body's id, or one of the two averages; empty until the user picks, which means the first saved body.
  const [chosen, setChosen] = useState('')
  const average: 'MALE' | 'FEMALE' | null = chosen === 'MALE' || chosen === 'FEMALE' ? chosen : null
  const figure =
    figures === undefined || average ? null : (figures.find((f) => String(f.id) === chosen) ?? figures[0] ?? null)
  const averageType = average ?? 'MALE'
  const choice = figure ? String(figure.id) : averageType
  // What is not filled in a body is replaced by averages on the server, so a picture depends on the numbers it was made from.
  const cacheKey = `${outfitId}:${savedVersion}:${figure ? `${figure.id}:${JSON.stringify(figure.body)}` : averageType}`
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
      .then((rows) => !cancelled && setFigures(rows))
      // Without the bodies the mannequin simply has average proportions.
      .catch(() => !cancelled && setFigures([]))
    return () => {
      cancelled = true
    }
  }, [])

  const enabled = status?.enabled === true
  const remaining = status?.remainingToday ?? 0
  const canClick = enabled && outfitId !== null && remaining > 0 && !busy && figures !== undefined

  async function run() {
    if (outfitId === null) return
    setError(null)
    setConfirming(false)
    setSaved(false)
    setBusy(true)
    try {
      const result = await api<AiPreviewResult>(`/api/outfits/${outfitId}/ai-preview`, {
        method: 'POST',
        json: figure ? { bodyId: figure.id } : { average: averageType },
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
      <h3>AI 체형 피팅</h3>
      {enabled && figures !== undefined && (
        <label className="ai-body">
          내 체형
          <select value={choice} disabled={busy} onChange={(e) => setChosen(e.target.value)}>
            {figures.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
            <option value="MALE">평균 남성</option>
            <option value="FEMALE">평균 여성</option>
          </select>
        </label>
      )}
      {enabled && figures?.length === 0 && (
        <p>저장된 내 체형이 없어 한국인 평균으로 만듭니다. 내 정보에서 체형을 저장하면 고를 수 있습니다.</p>
      )}
      <button disabled={!canClick} onClick={() => setConfirming(true)}>
        {image ? '다시 피팅하기' : 'AI 피팅 미리보기'}
      </button>
      {confirming && (
        <div role="group" aria-label="AI 체형 피팅 확인">
          <p>피팅할 때마다 요금이 발생합니다. 오늘 {remaining}회 남았어요. 진행할까요?</p>
          {figure ? (
            <p>‘{figure.name}’의 치수·체형 기준이 Google(Gemini)로 전송됩니다(이름은 보내지 않습니다). 적지 않은 치수는 평균값으로 채웁니다. 만든 사진은 ‘착용 사진’에 저장되며 나만 볼 수 있습니다.</p>
          ) : (
            <p>{averageType === 'MALE' ? '한국인 평균 남성(키 172cm, 몸무게 74kg)' : '한국인 평균 여성(키 160cm, 몸무게 57kg)'} 체형으로 만듭니다. 만든 사진은 ‘착용 사진’에 저장되며 나만 볼 수 있습니다.</p>
          )}
          <button onClick={() => void run()}>피팅하기</button>
          <button onClick={() => setConfirming(false)}>취소</button>
        </div>
      )}
      {status && !enabled && <p>AI 체형 피팅은 이 서버에서 사용할 수 없습니다</p>}
      {enabled && outfitId === null && <p>저장한 뒤에 사용할 수 있습니다</p>}
      {enabled && <p>오늘 {remaining}회 남음</p>}
      {busy && <p>AI가 피팅 중입니다… (최대 1분)</p>}
      {error && <p role="alert">{error} 코디 편집은 그대로 사용할 수 있습니다.</p>}
      {saved && (
        <p role="status">
          착용 사진에 저장했습니다. <Link to="/pictures">보러 가기</Link>
        </p>
      )}
      {image && <img src={image} alt="AI 체형 피팅 결과" className="ai-result" />}
    </section>
  )
}
