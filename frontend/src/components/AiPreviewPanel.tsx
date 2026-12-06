import { useEffect, useState } from 'react'
import { api, ApiError, messageOf } from '../api/client'
import type { AiPreviewResult, AiStatus } from '../api/types'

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

/** Optional realistic picture made by an AI model on the server. Failing or being switched off never blocks the mannequin. */
export default function AiPreviewPanel({ outfitId, savedVersion = 0 }: Props) {
  const [status, setStatus] = useState<AiStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const cacheKey = `${outfitId}:${savedVersion}`
  const [image, setImage] = useState<string | null>(() => made.get(cacheKey) ?? null)

  // A different outfit or a newer save: show what was already made for it, or nothing.
  useEffect(() => {
    setImage(made.get(cacheKey) ?? null)
    setConfirming(false)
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

  const enabled = status?.enabled === true
  const remaining = status?.remainingToday ?? 0
  const canClick = enabled && outfitId !== null && remaining > 0 && !busy

  async function run() {
    if (outfitId === null) return
    setError(null)
    setConfirming(false)
    setBusy(true)
    try {
      const result = await api<AiPreviewResult>(`/api/outfits/${outfitId}/ai-preview`, { method: 'POST' })
      const picture = `data:${result.mimeType};base64,${result.imageBase64}`
      made.set(cacheKey, picture)
      setImage(picture)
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
      <button disabled={!canClick} onClick={() => setConfirming(true)}>
        {image ? '다시 합성하기' : 'AI 합성 미리보기'}
      </button>
      {confirming && (
        <div role="group" aria-label="AI 합성 확인">
          <p>합성할 때마다 요금이 발생합니다. 오늘 {remaining}회 남았어요. 진행할까요?</p>
          <button onClick={() => void run()}>합성하기</button>
          <button onClick={() => setConfirming(false)}>취소</button>
        </div>
      )}
      {status && !enabled && <p>AI 합성은 이 서버에서 사용할 수 없습니다</p>}
      {enabled && outfitId === null && <p>저장한 뒤에 사용할 수 있습니다</p>}
      {enabled && <p>오늘 {remaining}회 남음</p>}
      {busy && <p>AI가 합성 중입니다… (최대 1분)</p>}
      {error && <p role="alert">{error} 마네킹 화면은 그대로 사용할 수 있습니다.</p>}
      {image && <img src={image} alt="AI 합성 결과" className="ai-result" />}
    </section>
  )
}
