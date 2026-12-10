import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, messageOf, type AiPictureData, type AiPictureSummary } from '../api'
import { MadeOn } from '../outfit/outfitViews'

/** One kept picture. The image needs the login header, so it is fetched as data instead of linked with <img src>. */
function PictureCard({ summary, onDeleted }: { summary: AiPictureSummary; onDeleted: () => void }) {
  const [image, setImage] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    api<AiPictureData>(`/api/ai/pictures/${summary.id}`)
      .then((p) => !cancelled && setImage(`data:${p.mimeType};base64,${p.imageBase64}`))
      .catch((e) => !cancelled && setError(messageOf(e)))
    return () => {
      cancelled = true
    }
  }, [summary.id])

  async function remove() {
    setError(null)
    try {
      await api(`/api/ai/pictures/${summary.id}`, { method: 'DELETE' })
      onDeleted()
    } catch (e) {
      setAsking(false)
      setError(messageOf(e))
    }
  }

  return (
    <li className="picture-card" data-testid={`picture-${summary.id}`}>
      {image ? <img src={image} alt={`${summary.outfitTitle} 착용 사진`} /> : <p className="picture-wait">{error ?? '불러오는 중…'}</p>}
      <p className="title">{summary.outfitTitle}</p>
      <p className="byline">
        {summary.bodyName && <span>{summary.bodyName} · </span>}
        <MadeOn createdAt={summary.createdAt} />
      </p>
      {image && error && <p role="alert">{error}</p>}
      {asking ? (
        <div className="actions" role="group" aria-label="삭제 확인">
          <span className="ask">삭제할까요?</span>
          <button className="danger" onClick={() => void remove()}>
            삭제하기
          </button>
          <button onClick={() => setAsking(false)}>취소</button>
        </div>
      ) : (
        <div className="actions">
          {image && (
            <a className="btn" href={image} download={`착용사진-${summary.id}.${image.startsWith('data:image/jpeg') ? 'jpg' : 'png'}`}>
              내려받기
            </a>
          )}
          <button onClick={() => setAsking(true)}>삭제</button>
        </div>
      )}
    </li>
  )
}

/** The AI pictures made on the user's own figure, newest first. Only the owner can see them. */
export default function PicturesPage() {
  const [pictures, setPictures] = useState<AiPictureSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    api<AiPictureSummary[]>('/api/ai/pictures')
      .then((rows) => !cancelled && setPictures(rows))
      .catch((e) => {
        if (cancelled) return
        setPictures([])
        setError(messageOf(e))
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <section data-testid="page-pictures">
      <div className="page-head">
        <h2>착용 사진</h2>
      </div>
      <p className="hint">AI 체형 피팅에서 저장한 체형을 골라 만든 사진이 여기에 저장됩니다. 나만 볼 수 있습니다.</p>
      {error && <p role="alert">{error}</p>}
      {pictures === null && <p className="empty">불러오는 중…</p>}
      {pictures?.length === 0 && !error && (
        <p className="empty">
          아직 저장된 사진이 없습니다. <Link to="/mine">내 코디에서 만들어 보기</Link>
        </p>
      )}
      <ul className="picture-grid">
        {pictures?.map((p) => (
          <PictureCard key={p.id} summary={p} onDeleted={() => setPictures((rows) => rows?.filter((r) => r.id !== p.id) ?? null)} />
        ))}
      </ul>
    </section>
  )
}
