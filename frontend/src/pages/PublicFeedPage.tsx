import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api, apiPublic, messageOf } from '../api/client'
import type { Outfit } from '../api/types'
import { useAuth } from '../AuthContext'
import OutfitThumb from '../components/OutfitThumb'
import { revealRef } from '../lib/reveal'
import { isNew, parseCategory, totalPrice } from '../lib/outfitSummary'
import { useLoginGate } from '../lib/useLoginGate'

const PAGE_SIZE = 20
type Sort = 'latest' | 'popular'

function Heart({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path
        d="M12 20.500s-8-4.900-8-10.800A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8 2.700c0 5.900-8 10.800-8 10.800z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** The first page of the site: open to visitors; acting on an outfit asks for a login. */
export default function PublicFeedPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const requireLogin = useLoginGate()
  const [params] = useSearchParams()
  const category = parseCategory(params.get('category'))
  const [sort, setSort] = useState<Sort>('latest')
  const [outfits, setOutfits] = useState<Outfit[] | null>(null)
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Only the newest request may update the list (a slow answer for the old sort must not overwrite the new one).
  const latestRequest = useRef(0)

  const loadPage = useCallback(async (p: number, by: Sort) => {
    const request = ++latestRequest.current
    try {
      const rows = await apiPublic<Outfit[]>(`/api/outfits/public?page=${p}&sort=${by}`)
      if (request !== latestRequest.current) return
      setOutfits((prev) => (p === 0 ? rows : [...(prev ?? []), ...rows]))
      setHasMore(rows.length >= PAGE_SIZE)
      setPage(p)
    } catch (e) {
      if (request !== latestRequest.current) return
      setOutfits((prev) => prev ?? [])
      setError(messageOf(e))
    }
  }, [])

  useEffect(() => {
    void loadPage(0, sort)
  }, [loadPage, sort])

  async function like(o: Outfit) {
    if (!requireLogin()) return
    setError(null)
    try {
      const updated = await api<Outfit>(`/api/outfits/${o.id}/like`, { method: 'POST' })
      setOutfits((prev) => prev?.map((x) => (x.id === updated.id ? updated : x)) ?? null)
    } catch (e) {
      setError(messageOf(e))
    }
  }

  async function copy(o: Outfit) {
    if (!requireLogin()) return
    setError(null)
    try {
      const copied = await api<Outfit>(`/api/outfits/${o.id}/copy`, { method: 'POST' })
      navigate(`/editor/${copied.id}`)
    } catch (e) {
      setError(messageOf(e))
    }
  }

  const shown = outfits?.filter((o) => !category || o.items.some((i) => i.category === category)) ?? null

  return (
    <div data-testid="page-public">
      <section className="feed">
      <div className="page-head">
        <div>
          <h1>
            공개 코디 <span className="count">{shown ? shown.length : 0}</span>
          </h1>
          <p className="sub">마네킹에 입혀 보고, 마음에 드는 코디는 가져가서 내 것으로 바꿔 보세요.</p>
        </div>
        <div className="sort" role="group" aria-label="정렬">
          <button className="link" aria-pressed={sort === 'latest'} onClick={() => setSort('latest')}>
            최신순
          </button>
          <button className="link" aria-pressed={sort === 'popular'} onClick={() => setSort('popular')}>
            인기순
          </button>
        </div>
      </div>

      {error && <p role="alert">{error}</p>}
      {shown === null && <p className="empty">불러오는 중…</p>}
      {shown?.length === 0 && !error && (
        <p className="empty">{category ? '이 종류가 들어간 공개 코디가 없습니다' : '공개된 코디가 아직 없습니다'}</p>
      )}
      <ul className="outfit-grid">
        {shown?.map((o, n) => {
          const total = totalPrice(o.items)
          return (
            <li
              key={o.id}
              ref={revealRef}
              style={{ '--reveal-delay': `${(n % 4) * 70}ms` } as CSSProperties}
              data-testid={`outfit-${o.id}`}
              className="outfit-card reveal"
            >
              <Link to={`/outfits/${o.id}`} className="thumb" aria-label={`${o.title} 보기`} tabIndex={-1}>
                <OutfitThumb items={o.items} />
                {isNew(o.createdAt) && <span className="tag">NEW</span>}
                <span className="peek" aria-hidden="true">
                  {o.items.map((i, n) => (
                    <span key={n}>{i.title}</span>
                  ))}
                </span>
              </Link>
              <div className="meta">
                <Link to={`/outfits/${o.id}`} className="title">
                  {o.title}
                </Link>
                {total !== null && <p className="price">{total.toLocaleString()}원</p>}
                <div className="byline">
                  <span>by {o.ownerName}</span> <span>♥ {o.likeCount}</span>
                </div>
              </div>
              <div className="actions">
                {o.ownerId !== user?.id && (
                  <button
                    className="icon"
                    aria-label="좋아요"
                    aria-pressed={o.likedByMe}
                    onClick={() => void like(o)}
                  >
                    <Heart filled={o.likedByMe} />
                  </button>
                )}
                <button onClick={() => void copy(o)}>가져오기</button>
              </div>
            </li>
          )
        })}
      </ul>
      {hasMore && (
        <button className="more" onClick={() => void loadPage(page + 1, sort)}>
          더 보기
        </button>
      )}
      </section>
    </div>
  )
}
