import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, messageOf, type Outfit, type OutfitStatus } from '../api'
import { OutfitThumb } from './outfitViews'

const STATUS_LABEL: Record<OutfitStatus, string> = { DRAFT: '초안', PUBLISHED: '공개 중', HIDDEN: '숨겨짐' }

export default function MyOutfitsPage() {
  const [outfits, setOutfits] = useState<Outfit[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setOutfits(await api<Outfit[]>('/api/outfits/mine'))
    } catch (e) {
      setOutfits([])
      setError(messageOf(e))
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  /** Buttons only guide the user; the server decides. Its message is shown as it is. */
  async function run(action: () => Promise<unknown>) {
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(messageOf(e))
    }
    await load()
  }

  function remove(o: Outfit) {
    if (!window.confirm(`"${o.title}" 코디를 삭제할까요?`)) return
    void run(() => api(`/api/outfits/${o.id}`, { method: 'DELETE' }))
  }

  return (
    <section data-testid="page-mine">
      <div className="page-head">
        <h2>내 코디</h2>
      </div>
      {error && <p role="alert">{error}</p>}
      {outfits === null && <p className="empty">불러오는 중…</p>}
      {outfits?.length === 0 && !error && <p className="empty">아직 만든 코디가 없습니다</p>}
      <ul className="outfit-grid">
        {outfits?.map((o) => (
          <li key={o.id} data-testid={`outfit-${o.id}`} className="outfit-card">
            <Link to={`/outfits/${o.id}`} className="thumb" aria-label={`${o.title} 보기`} tabIndex={-1}>
              <OutfitThumb items={o.items} />
            </Link>
            <div className="meta">
              <Link to={`/outfits/${o.id}`} className="title">
                {o.title}
              </Link>
              <div className="byline">
                <span className="status" data-status={o.status}>
                  {o.status === 'HIDDEN' && o.hiddenByAdmin ? '관리자가 숨김' : STATUS_LABEL[o.status]}
                </span>{' '}
                <span>♥ {o.likeCount}</span>
              </div>
            </div>
            <div className="actions">
              {o.status === 'DRAFT' && (
                <>
                  <Link to={`/editor/${o.id}`} className="btn">
                    수정
                  </Link>
                  <button onClick={() => void run(() => api(`/api/outfits/${o.id}/publish`, { method: 'POST' }))}>공개</button>
                </>
              )}
              {o.status === 'PUBLISHED' && (
                <button onClick={() => void run(() => api(`/api/outfits/${o.id}/hide`, { method: 'POST' }))}>숨김</button>
              )}
              {o.status === 'HIDDEN' && !o.hiddenByAdmin && (
                <button onClick={() => void run(() => api(`/api/outfits/${o.id}/unhide`, { method: 'POST' }))}>다시 공개</button>
              )}
              {/* Same rule as the server: anything but a published outfit can be deleted. */}
              {o.status !== 'PUBLISHED' && <button onClick={() => remove(o)}>삭제</button>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
