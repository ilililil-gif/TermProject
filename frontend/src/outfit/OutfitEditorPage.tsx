import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, messageOf, type CatalogItem, type Outfit } from '../api'
import { draftStore, toPlaced, toRequestItems, type PlacedItemWithMeta, defaultPlacement } from './outfit'
import AiPreviewPanel from '../ai/AiPreviewPanel'
import { OutfitInfo } from './outfitViews'
import CatalogPanel from '../catalog/CatalogPanel'

export default function OutfitEditorPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const key = `editor:${id ?? 'new'}`

  const [title, setTitle] = useState('')
  const [items, setItems] = useState<PlacedItemWithMeta[]>([])
  const [outfitId, setOutfitId] = useState<number | null>(null)
  const [savedVersion, setSavedVersion] = useState(0)
  const [editable, setEditable] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // The id this page just created itself: the route changes to /editor/<id>, but nothing needs loading.
  const createdHere = useRef<string | null>(null)

  useEffect(() => {
    if (id && createdHere.current === id) {
      createdHere.current = null // consumed: coming back to this id later must load it normally
      return
    }
    let cancelled = false
    ;(async () => {
      try {
        const saved = id ? await api<Outfit>(`/api/outfits/${id}`) : null
        // A draft left in this tab only counts while the outfit is still editable; once published it is stale.
        if (saved && saved.status !== 'DRAFT') draftStore.clear(key)
        const draft = draftStore.load(key)
        const base = draft ?? (saved ? { title: saved.title, items: saved.items } : { title: '', items: [] })
        const placed = toPlaced(base.items)
        if (cancelled) return
        setOutfitId(saved?.id ?? null)
        setEditable(!saved || saved.status === 'DRAFT')
        setTitle(base.title)
        setItems(placed)
      } catch (e) {
        if (!cancelled) setError(messageOf(e))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [id, key])

  // Keep the unsaved state on every change, so a 401 from any request (catalog, save, ...) that sends the user to
  // the login page does not lose the work. A successful save clears it.
  const keyRef = useRef(key)
  keyRef.current = key
  useEffect(() => {
    if (loading || !editable || (title === '' && items.length === 0)) return
    draftStore.save(keyRef.current, { title, items })
  }, [title, items, loading, editable])

  function onPick(item: CatalogItem) {
    const [placed] = toPlaced([{ ...item, ...defaultPlacement(item.category) }])
    // One item per category: picking again replaces the earlier one.
    setItems((prev) => [...prev.filter((i) => i.category !== item.category), placed])
  }

  /** Creates or updates the outfit. The autosaved draft stays in sessionStorage until the server accepted it,
   * so a failed save (401, server error, no network) never loses the work. */
  async function persist(): Promise<Outfit> {
    const body = { title: title.trim(), items: toRequestItems(items) }
    const saved = outfitId
      ? await api<Outfit>(`/api/outfits/${outfitId}`, { method: 'PUT', json: body })
      : await api<Outfit>('/api/outfits', { method: 'POST', json: body })
    draftStore.clear(key)
    setOutfitId(saved.id)
    setSavedVersion((v) => v + 1)
    if (!id) {
      createdHere.current = String(saved.id)
      navigate(`/editor/${saved.id}`, { replace: true })
    }
    return saved
  }

  async function run(after?: (saved: Outfit) => Promise<void>) {
    setError(null)
    setBusy(true)
    try {
      const saved = await persist()
      if (after) await after(saved)
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <p>불러오는 중…</p>

  return (
    <section className="editor">
      <div className="editor-main">
        {!editable && <p>초안 상태의 코디만 수정할 수 있습니다</p>}
        {error && <p role="alert">{error}</p>}
        <label>
          제목
          <input value={title} maxLength={50} disabled={!editable} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className="fit-board">
          {items.length === 0 ? (
            <p className="empty-pick">상의, 하의, 신발을 골라 보세요. 고른 옷과 가격 합계가 여기에 모여요.</p>
          ) : (
            <OutfitInfo
              items={items}
              onRemove={editable ? (c) => setItems((prev) => prev.filter((x) => x.category !== c)) : undefined}
            />
          )}
        </div>
        {editable && (
          <div>
            <button disabled={busy} onClick={() => void run()}>
              저장
            </button>
            <button
              disabled={busy}
              onClick={() =>
                void run(async (saved) => {
                  await api<Outfit>(`/api/outfits/${saved.id}/publish`, { method: 'POST' })
                  navigate('/mine')
                })
              }
            >
              공개
            </button>
          </div>
        )}
        <AiPreviewPanel outfitId={outfitId} savedVersion={savedVersion} />
      </div>
      {editable && (
        <div>
          <CatalogPanel onPick={onPick} />
        </div>
      )}
    </section>
  )
}
