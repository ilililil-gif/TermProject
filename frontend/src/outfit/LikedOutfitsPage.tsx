import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, messageOf, type Outfit } from '../api'
import { PublicOutfitCard } from './outfitViews'
import { addItemsOfCopy } from './outfit'
import { useAuth } from '../user/auth'

/** The published outfits the user has liked, most recently liked first. */
export default function LikedOutfitsPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [outfits, setOutfits] = useState<Outfit[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  // While a copy is being made the button is locked, so a double click cannot make two copies.
  const [copying, setCopying] = useState(false)

  useEffect(() => {
    let cancelled = false
    api<Outfit[]>('/api/outfits/liked')
      .then((rows) => !cancelled && setOutfits(rows))
      .catch((e) => {
        if (cancelled) return
        setOutfits([])
        setError(messageOf(e))
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function copy(o: Outfit) {
    setError(null)
    setCopying(true)
    try {
      const copied = await api<Outfit>(`/api/outfits/${o.id}/copy`, { method: 'POST' })
      if (user) addItemsOfCopy(user.id, copied.items)
      navigate(`/editor/${copied.id}`)
    } catch (e) {
      setError(messageOf(e))
      setCopying(false)
    }
  }

  return (
    <section data-testid="page-likes">
      <div className="page-head">
        <h2>좋아요한 코디</h2>
      </div>
      {error && <p role="alert">{error}</p>}
      {outfits === null && <p className="empty">불러오는 중…</p>}
      {outfits?.length === 0 && !error && (
        <p className="empty">
          아직 좋아요한 코디가 없습니다. <Link to="/outfits">공개 코디 둘러보기</Link>
        </p>
      )}
      <ul className="outfit-grid">
        {outfits?.map((o, n) => (
          <PublicOutfitCard key={o.id} outfit={o} delayMs={(n % 4) * 70}>
            <div className="actions">
              <button disabled={copying} onClick={() => void copy(o)}>
                가져오기
              </button>
            </div>
          </PublicOutfitCard>
        ))}
      </ul>
    </section>
  )
}
