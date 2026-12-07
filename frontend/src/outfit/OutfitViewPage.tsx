import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, apiPublic, messageOf, type Outfit } from '../api'
import { useAuth, useLoginGate } from '../user/auth'
import AiPreviewPanel from '../ai/AiPreviewPanel'
import { OutfitInfo, OutfitThumb } from './outfitViews'

export default function OutfitViewPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const requireLogin = useLoginGate()
  const [outfit, setOutfit] = useState<Outfit | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setOutfit(await apiPublic<Outfit>(`/api/outfits/${id}`))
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
          <div className="view-photos">
            <OutfitThumb items={outfit.items} eager />
          </div>
          <div>
            <h2>{outfit.title}</h2>
            <p className="byline">
              by {outfit.ownerName} · <span>♥ {outfit.likeCount}</span>
            </p>
            <OutfitInfo items={outfit.items} />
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
              {mine && outfit.status === 'HIDDEN' && !outfit.hiddenByAdmin && (
                <button
                  onClick={() =>
                    void act(async () => setOutfit(await api<Outfit>(`/api/outfits/${outfit.id}/unhide`, { method: 'POST' })))
                  }
                >
                  다시 공개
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
