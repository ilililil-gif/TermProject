import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, messageOf } from '../api/client'
import type { Outfit } from '../api/types'
import { useAuth } from '../AuthContext'
import AiPreviewPanel from '../components/AiPreviewPanel'
import MannequinCanvas from '../components/MannequinCanvas'
import { toPlacedAll, type PlacedItemWithMeta } from '../lib/outfitItems'

export default function OutfitViewPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [outfit, setOutfit] = useState<Outfit | null>(null)
  const [items, setItems] = useState<PlacedItemWithMeta[]>([])
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const o = await api<Outfit>(`/api/outfits/${id}`)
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
        <>
          <h2>{outfit.title}</h2>
          <p>
            by {outfit.ownerName} · <span>♥ {outfit.likeCount}</span>
          </p>
          <MannequinCanvas items={items} />
          <ul>
            {outfit.items.map((i, n) => (
              <li key={n}>
                {i.linkUrl ? (
                  <a href={i.linkUrl} target="_blank" rel="noopener noreferrer">
                    {i.title}
                  </a>
                ) : (
                  i.title
                )}
                {i.price != null && <span> {i.price.toLocaleString()}원</span>}
              </li>
            ))}
          </ul>
          <div>
            {!mine && outfit.status === 'PUBLISHED' && (
              <button
                onClick={() =>
                  void act(async () => setOutfit(await api<Outfit>(`/api/outfits/${outfit.id}/like`, { method: 'POST' })))
                }
              >
                좋아요
              </button>
            )}
            <button
              onClick={() =>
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
          <AiPreviewPanel outfitId={outfit.id} />
        </>
      )}
    </section>
  )
}
