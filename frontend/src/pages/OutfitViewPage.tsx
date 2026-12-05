import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, apiPublic, messageOf } from '../api/client'
import type { Outfit } from '../api/types'
import { useAuth } from '../AuthContext'
import AiPreviewPanel from '../components/AiPreviewPanel'
import MannequinCanvas from '../components/MannequinCanvas'
import { toPlacedAll, type PlacedItemWithMeta } from '../lib/outfitItems'
import { won } from '../lib/outfitSummary'
import { useLoginGate } from '../lib/useLoginGate'

export default function OutfitViewPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const requireLogin = useLoginGate()
  const [outfit, setOutfit] = useState<Outfit | null>(null)
  const [items, setItems] = useState<PlacedItemWithMeta[]>([])
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const o = await apiPublic<Outfit>(`/api/outfits/${id}`)
      setOutfit(o)
      setItems(await toPlacedAll(o.items))
    } catch (e) {
      setError(messageOf(e))
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  async function act(action: () => Promise<void>) {
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(messageOf(e))
    }
  }

  const mine = outfit && user && outfit.ownerId === user.id
  const canHide = outfit && user && outfit.status === 'PUBLISHED' && (mine || user.role === 'ADMIN')

  return (
    <section>
      {error && <p role="alert">{error}</p>}
      {outfit && (
        <div className="view">
          <MannequinCanvas items={items} />
          <div>
            <h2>{outfit.title}</h2>
            <p className="byline">
              by {outfit.ownerName} · <span>♥ {outfit.likeCount}</span>
            </p>
            <ul className="item-list">
              {outfit.items.map((i, n) => (
                <li key={n}>
                  {i.linkUrl ? (
                    <a href={i.linkUrl} target="_blank" rel="noopener noreferrer">
                      {i.title}
                    </a>
                  ) : (
                    <span>{i.title}</span>
                  )}
                  {i.price != null && <span className="price">{won(i.price)}</span>}
                </li>
              ))}
            </ul>
            <div className="buttons">
              {!mine && outfit.status === 'PUBLISHED' && (
                <button
                  onClick={() =>
                    requireLogin() &&
                    void act(async () => setOutfit(await api<Outfit>(`/api/outfits/${outfit.id}/like`, { method: 'POST' })))
                  }
                >
                  좋아요
                </button>
              )}
              <button
                className="primary"
                onClick={() =>
                  requireLogin() &&
                  void act(async () => {
                    const copied = await api<Outfit>(`/api/outfits/${outfit.id}/copy`, { method: 'POST' })
                    navigate(`/editor/${copied.id}`)
                  })
                }
              >
                가져오기
              </button>
              {canHide && (
                <button
                  onClick={() =>
                    void act(async () => setOutfit(await api<Outfit>(`/api/outfits/${outfit.id}/hide`, { method: 'POST' })))
                  }
                >
                  숨김
                </button>
              )}
            </div>
            {user && <AiPreviewPanel outfitId={outfit.id} />}
          </div>
        </div>
      )}
    </section>
  )
}
