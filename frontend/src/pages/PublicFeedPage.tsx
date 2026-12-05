import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, messageOf } from '../api/client'
import type { Outfit } from '../api/types'
import { useAuth } from '../AuthContext'

const PAGE_SIZE = 20

export default function PublicFeedPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [outfits, setOutfits] = useState<Outfit[] | null>(null)
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadPage = useCallback(async (p: number) => {
    try {
      const rows = await api<Outfit[]>(`/api/outfits/public?page=${p}`)
      setOutfits((prev) => (p === 0 ? rows : [...(prev ?? []), ...rows]))
      setHasMore(rows.length >= PAGE_SIZE)
      setPage(p)
    } catch (e) {
      setOutfits((prev) => prev ?? [])
      setError(messageOf(e))
    }
  }, [])

  useEffect(() => {
    void loadPage(0)
  }, [loadPage])

  async function like(o: Outfit) {
    setError(null)
    try {
      const updated = await api<Outfit>(`/api/outfits/${o.id}/like`, { method: 'POST' })
      setOutfits((prev) => prev?.map((x) => (x.id === updated.id ? updated : x)) ?? null)
    } catch (e) {
      setError(messageOf(e))
    }
  }

  async function copy(o: Outfit) {
    setError(null)
    try {
      const copied = await api<Outfit>(`/api/outfits/${o.id}/copy`, { method: 'POST' })
      navigate(`/editor/${copied.id}`)
    } catch (e) {
      setError(messageOf(e))
    }
  }

  return (
    <section data-testid="page-public">
      <h2>공개 코디</h2>
      {error && <p role="alert">{error}</p>}
      {outfits === null && <p>불러오는 중…</p>}
      {outfits?.length === 0 && !error && <p>공개된 코디가 아직 없습니다</p>}
      <ul className="outfit-list">
        {outfits?.map((o) => (
          <li key={o.id} data-testid={`outfit-${o.id}`}>
            <Link to={`/outfits/${o.id}`}>{o.title}</Link> <span>by {o.ownerName}</span> <span>♥ {o.likeCount}</span>
            <span className="thumbs">
              {o.items.map((i, n) => (
                <img key={n} src={i.imageUrl} alt="" width={40} height={40} />
              ))}
            </span>
            {o.ownerId !== user?.id && <button onClick={() => void like(o)}>좋아요</button>}
            <button onClick={() => void copy(o)}>가져오기</button>
          </li>
        ))}
      </ul>
      {hasMore && <button onClick={() => void loadPage(page + 1)}>더 보기</button>}
    </section>
  )
}
