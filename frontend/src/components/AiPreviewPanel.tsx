import { useEffect, useState } from 'react'
import { api, ApiError, messageOf } from '../api/client'
import type { AiPreviewResult, AiStatus } from '../api/types'

interface Props {
  /** The saved outfit to preview; the AI works from what is stored on the server, so it must be saved first. */
  outfitId: number | null
}

/** Optional realistic picture made by an AI model on the server. Failing or being switched off never blocks the mannequin. */
export default function AiPreviewPanel({ outfitId }: Props) {
  const [status, setStatus] = useState<AiStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [image, setImage] = useState<string | null>(null)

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
    setBusy(true)
    try {
      const result = await api<AiPreviewResult>(`/api/outfits/${outfitId}/ai-preview`, { method: 'POST' })
      setImage(`data:${result.mimeType};base64,${result.imageBase64}`)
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
      <button disabled={!canClick} onClick={() => void run()}>
        AI 합성 미리보기
      </button>
      {status && !enabled && <p>AI 합성은 이 서버에서 사용할 수 없습니다</p>}
      {enabled && outfitId === null && <p>저장한 뒤에 사용할 수 있습니다</p>}
      {enabled && <p>오늘 {remaining}회 남음</p>}
      {busy && <p>AI가 합성 중입니다… (최대 1분)</p>}
      {error && <p role="alert">{error} 마네킹 화면은 그대로 사용할 수 있습니다.</p>}
      {image && <img src={image} alt="AI 합성 결과" className="ai-result" />}
    </section>
  )
}
