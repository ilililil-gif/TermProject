import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, messageOf, type Outfit } from '../api'
import { autosaveDone } from './autosave'
import { GROUPS, groupOf } from './outfit'
import { MadeOn, OutfitThumb } from './outfitViews'
import { Tags } from './tags'

const PAGE_SIZE = 10

export default function MyOutfitsPage() {
  const [outfits, setOutfits] = useState<Outfit[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  // How many of the newest outfits to ask for; "더 보기" adds a page.
  const [limit, setLimit] = useState(PAGE_SIZE)
  // The card whose deletion is being confirmed. Asked on the page: some embedded browsers suppress window.confirm().
  const [deleting, setDeleting] = useState<number | null>(null)

  const load = useCallback(async () => {
    try {
      await autosaveDone()
      setOutfits(await api<Outfit[]>(`/api/outfits/mine?limit=${limit}`))
    } catch (e) {
      setOutfits([])
      setError(messageOf(e))
    }
  }, [limit])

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
    setDeleting(null)
    void run(() => api(`/api/outfits/${o.id}`, { method: 'DELETE' }))
  }

  return (
    <section data-testid="page-mine">
      <div className="page-head">
        <h2>내 코디</h2>
      </div>
      {error && <p role="alert">{error}</p>}
      {outfits === null && <p className="empty">불러오는 중…</p>}
      {outfits?.length === 0 && !error && (
        <div className="empty">
          <p>아직 만든 코디가 없습니다</p>
          <Link to="/editor" className="btn primary">
            코디 만들러 가기
          </Link>
        </div>
      )}
      {outfits !== null &&
        outfits.length > 0 &&
        GROUPS.map((group) => {
          const rows = outfits.filter((o) => groupOf(o).key === group.key)
          return (
            <section key={group.key} className="mine-group" aria-labelledby={`mine-${group.key}`}>
              <h3 id={`mine-${group.key}`}>
                {group.label} <span>{rows.length}</span>
              </h3>
              <p className="hint">{group.hint}</p>
              {rows.length > 0 && (
                <ul className="outfit-grid">
                  {rows.map((o) => (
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
                          {o.status === 'HIDDEN' && o.hiddenByAdmin ? '관리자가 숨김' : groupOf(o).label}
                        </span>{' '}
                        <span>♥ {o.likeCount}</span> <MadeOn createdAt={o.createdAt} />
                      </div>
                      <Tags genders={o.genders} seasons={o.seasons} styles={o.styles} />
                    </div>
                    {deleting === o.id ? (
                      <div className="actions" role="group" aria-label="삭제 확인">
                        <span className="ask">삭제할까요?</span>
                        <button className="danger" onClick={() => remove(o)}>
                          삭제하기
                        </button>
                        <button onClick={() => setDeleting(null)}>취소</button>
                      </div>
                    ) : (
                      <div className="actions">
                        {/* A temporary save is finished (public or private) on the editor page, never straight from here. */}
                        {o.status === 'DRAFT' && !o.copied && (
                          <Link to={`/editor/${o.id}`} className="btn">
                            수정
                          </Link>
                        )}
                        {o.status === 'PUBLISHED' && (
                          <button onClick={() => void run(() => api(`/api/outfits/${o.id}/hide`, { method: 'POST' }))}>비공개</button>
                        )}
                        {o.status === 'HIDDEN' && !o.hiddenByAdmin && (
                          <button onClick={() => void run(() => api(`/api/outfits/${o.id}/unhide`, { method: 'POST' }))}>공개</button>
                        )}
                        {/* Same rule as the server: anything but a published outfit can be deleted. */}
                        {o.status !== 'PUBLISHED' && <button onClick={() => setDeleting(o.id)}>삭제</button>}
                      </div>
                    )}
                  </li>
                  ))}
                </ul>
              )}
            </section>
          )
        })}
      {outfits !== null && outfits.length >= limit && (
        <button className="more" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
          더 보기
        </button>
      )}
    </section>
  )
}
