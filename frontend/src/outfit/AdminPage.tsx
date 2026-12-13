import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api, messageOf, type Outfit } from '../api'
import { useAuth } from '../user/auth'
import { PublicOutfitCard } from './outfitViews'

/** Admins only: the outfits an admin hid, which only an admin can make public again. */
export default function AdminPage() {
  const { user, ready } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  // null while loading
  const [hidden, setHidden] = useState<Outfit[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isAdmin) return
    let cancelled = false
    api<Outfit[]>('/api/outfits/hidden')
      .then((rows) => !cancelled && setHidden(rows))
      .catch((e) => {
        if (cancelled) return
        setHidden([])
        setError(messageOf(e))
      })
    return () => {
      cancelled = true
    }
  }, [isAdmin])

  async function showAgain(o: Outfit) {
    setError(null)
    try {
      await api<Outfit>(`/api/outfits/${o.id}/unhide`, { method: 'POST' })
      setHidden((prev) => prev?.filter((x) => x.id !== o.id) ?? null)
    } catch (e) {
      setError(messageOf(e))
    }
  }

  if (!ready) return <p>불러오는 중…</p>
  // The server refuses anyone else too; this only keeps a normal user from seeing an empty page.
  if (!isAdmin) return <Navigate to="/" replace />

  return (
    <div className="admin-page">
      <h2>관리자</h2>
      <section aria-label="숨김 처리 코디">
        <h3>숨김 처리 코디</h3>
        {error && <p role="alert">{error}</p>}
        {hidden === null ? (
          <p>불러오는 중…</p>
        ) : hidden.length === 0 ? (
          <p className="empty">관리자가 숨긴 코디가 없습니다</p>
        ) : (
          <ul className="outfit-grid">
            {hidden.map((o, n) => (
              <PublicOutfitCard key={o.id} outfit={o} delayMs={(n % 4) * 70}>
                <div className="actions">
                  <button onClick={() => void showAgain(o)}>공개</button>
                </div>
              </PublicOutfitCard>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
