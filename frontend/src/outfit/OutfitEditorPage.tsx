import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, messageOf, TOKEN_KEY, type CatalogItem, type Gender, type Outfit, type Season, type Style } from '../api'
import { draftStore, toPlaced, toRequestItems, type PlacedItemWithMeta, defaultPlacement } from './outfit'
import { OutfitInfo } from './outfitViews'
import TagChoices from './TagChoices'
import { trackAutosave } from './autosave'
import CatalogPanel from '../catalog/CatalogPanel'
import { useAuth } from '../user/auth'

/** The name an automatic save gives an outfit that has none yet: the server requires one. */
const UNTITLED = '제목 없음'

/** What a save would send, as one string, to tell whether anything changed since the last one. */
function fingerprint(title: string, items: PlacedItemWithMeta[], genders: Gender[], seasons: Season[], styles: Style[]) {
  return JSON.stringify([title.trim(), toRequestItems(items), [...genders].sort(), [...seasons].sort(), [...styles].sort()])
}

const NOTHING = fingerprint('', [], [], [], [])

export default function OutfitEditorPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const key = `editor:${id ?? 'new'}`

  const [title, setTitle] = useState('')
  const [items, setItems] = useState<PlacedItemWithMeta[]>([])
  const [genders, setGenders] = useState<Gender[]>([])
  const [seasons, setSeasons] = useState<Season[]>([])
  const [styles, setStyles] = useState<Style[]>([])
  const [outfitId, setOutfitId] = useState<number | null>(null)
  const [editable, setEditable] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // A copy of someone else's outfit can be edited and saved, but not published.
  const [copied, setCopied] = useState(false)
  // Set once "저장" was pressed here: the outfit is finished (private at first) and who sees it can be switched.
  const [done, setDone] = useState<'HIDDEN' | 'PUBLISHED' | null>(null)
  // What was on the screen when "임시저장" last worked. The "저장했습니다" note shows until something is changed.
  const [keptAs, setKeptAs] = useState<string | null>(null)
  // The id this page just created itself: the route changes to /editor/<id>, but nothing needs loading.
  const createdHere = useRef<string | null>(null)
  // For the automatic save: which outfit the fields below belong to, what the server has, and whether a save is running.
  const loadedKey = useRef<string | null>(null)
  const baseline = useRef(NOTHING)
  const saving = useRef(false)

  useEffect(() => {
    if (id && createdHere.current === id) {
      createdHere.current = null // consumed: coming back to this id later must load it normally
      loadedKey.current = key
      return
    }
    loadedKey.current = null
    let cancelled = false
    ;(async () => {
      try {
        const saved = id ? await api<Outfit>(`/api/outfits/${id}`) : null
        // A draft left in this tab only counts while the outfit is still editable; once published it is stale.
        if (saved && saved.status !== 'DRAFT') draftStore.clear(key)
        const draft = draftStore.load(key)
        const base = draft ?? saved ?? { title: '', items: [], seasons: [], styles: [], genders: [] }
        const placed = toPlaced(base.items)
        if (cancelled) return
        setOutfitId(saved?.id ?? null)
        setEditable(!saved || saved.status === 'DRAFT')
        setCopied(saved?.copied ?? false)
        setDone(null)
        setTitle(base.title)
        setItems(placed)
        setSeasons(base.seasons ?? [])
        setStyles(base.styles ?? [])
        setGenders(base.genders ?? [])
        baseline.current = saved
          ? fingerprint(saved.title, toPlaced(saved.items), saved.genders ?? [], saved.seasons ?? [], saved.styles ?? [])
          : NOTHING
        loadedKey.current = key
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
    if (loading || !editable || (title === '' && items.length === 0 && seasons.length === 0 && styles.length === 0 && genders.length === 0)) return
    draftStore.save(keyRef.current, { title, items, seasons, styles, genders })
  }, [title, items, seasons, styles, genders, loading, editable])

  // Leaving the editor (another page of the site, closing the tab, typing another address) keeps the work as a
  // temporary save. `live` is what was on the screen last, read by the handlers below after it is gone.
  const live = useRef({ key, title, items, genders, seasons, styles, outfitId, editable })
  useEffect(() => {
    live.current = { key, title, items, genders, seasons, styles, outfitId, editable }
  })

  function autosave() {
    const now = live.current
    if (loadedKey.current !== now.key || !now.editable || saving.current) return
    const next = fingerprint(now.title, now.items, now.genders, now.seasons, now.styles)
    if (next === baseline.current) return
    // A new outfit is worth keeping once it has a title or a piece of clothing.
    if (now.outfitId === null && now.title.trim() === '' && now.items.length === 0) return
    // Logged out or the login expired: the draft kept in this tab is restored after logging in again.
    if (!localStorage.getItem(TOKEN_KEY)) return

    const before = baseline.current
    baseline.current = next // leaving can be noticed twice; send once
    const draft = { title: now.title, items: now.items, seasons: now.seasons, styles: now.styles, genders: now.genders }
    // A new outfit's draft goes at once, or reloading the page would offer the same work again and save it twice.
    if (now.outfitId === null) draftStore.clear(now.key)
    const json = {
      title: now.title.trim() || UNTITLED,
      items: toRequestItems(now.items),
      seasons: now.seasons,
      styles: now.styles,
      genders: now.genders,
    }
    const path = now.outfitId === null ? '/api/outfits' : `/api/outfits/${now.outfitId}`
    // keepalive lets the request finish after the page is closed.
    const request = api<Outfit>(path, { method: now.outfitId === null ? 'POST' : 'PUT', json, keepalive: true })
    trackAutosave(
      request.then(
        () => draftStore.clear(now.key),
        () => {
          baseline.current = before
          draftStore.save(now.key, draft)
        },
      ),
    )
  }

  useEffect(() => {
    window.addEventListener('pagehide', autosave)
    return () => {
      window.removeEventListener('pagehide', autosave)
      autosave()
    }
    // autosave only reads refs, so the one made for this outfit stays right.
  }, [key])

  function onPick(item: CatalogItem) {
    const [placed] = toPlaced([{ ...item, ...defaultPlacement(item.category) }])
    // One top, one pair of bottoms and one pair of shoes: picking again replaces. Accessories add up.
    setItems((prev) =>
      item.category === 'ACCESSORY'
        ? [...prev.filter((i) => i.imageUrl !== item.imageUrl || i.category !== item.category), placed]
        : [...prev.filter((i) => i.category !== item.category), placed],
    )
  }

  /** Creates or updates the outfit. The autosaved draft stays in sessionStorage until the server accepted it,
   * so a failed save (401, server error, no network) never loses the work. */
  async function persist(): Promise<Outfit> {
    const body = { title: title.trim(), items: toRequestItems(items), seasons, styles, genders }
    saving.current = true
    let saved: Outfit
    try {
      saved = outfitId
        ? await api<Outfit>(`/api/outfits/${outfitId}`, { method: 'PUT', json: body })
        : await api<Outfit>('/api/outfits', { method: 'POST', json: body })
    } finally {
      saving.current = false
    }
    baseline.current = fingerprint(title, items, genders, seasons, styles)
    draftStore.clear(key)
    setOutfitId(saved.id)
    if (!id) {
      createdHere.current = String(saved.id)
      navigate(`/editor/${saved.id}`, { replace: true })
    }
    return saved
  }

  async function run(after?: (saved: Outfit) => Promise<void>) {
    setError(null)
    setKeptAs(null)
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

  /** "임시저장": saves what is on the screen and says so. */
  function keep() {
    const shown = fingerprint(title, items, genders, seasons, styles)
    return run(async () => setKeptAs(shown))
  }

  /** "저장": saves what is on the screen and finishes it as private. */
  function finish() {
    return run(async (saved) => {
      await api<Outfit>(`/api/outfits/${saved.id}/keep-private`, { method: 'POST' })
      setDone('HIDDEN')
      setEditable(false)
    })
  }

  async function show(visibility: 'HIDDEN' | 'PUBLISHED') {
    if (visibility === done) return
    setError(null)
    setBusy(true)
    try {
      await api<Outfit>(`/api/outfits/${outfitId}/${visibility === 'PUBLISHED' ? 'unhide' : 'hide'}`, { method: 'POST' })
      setDone(visibility)
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <p>불러오는 중…</p>

  // Shown under the buttons until something is changed after "임시저장".
  const keptNote = !done && keptAs === fingerprint(title, items, genders, seasons, styles) && (
    <p role="status" className="kept-note">
      저장했습니다. <Link to="/mine">내 코디 보기</Link>
    </p>
  )

  return (
    <section className={editable ? 'editor' : 'editor read-only'}>
      <div className="editor-main editor-top">
        {!editable && !done && <p>임시저장 상태의 코디만 수정할 수 있습니다</p>}
        {error && <p role="alert">{error}</p>}
        <label>
          <span>
            제목 <span className="title-count">{title.length}/20</span>
          </span>
          <input aria-label="제목" value={title} maxLength={20} disabled={!editable} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <TagChoices
          genders={genders}
          seasons={seasons}
          styles={styles}
          disabled={!editable || copied}
          onGenders={setGenders}
          onSeasons={setSeasons}
          onStyles={setStyles}
        />
      </div>
      {editable && user && (
        <div className="editor-pick">
          <CatalogPanel
            owner={user.id}
            onPick={onPick}
            picked={items.map((i) => i.category)}
            onFree={(category) => setItems((prev) => prev.filter((i) => i.category !== category))}
          />
        </div>
      )}
      <div className="editor-side">
        <div className="fit-board">
          <OutfitInfo
            items={items}
            alwaysTotal
            onPrice={
              editable
                ? (row, price) => setItems((prev) => prev.map((x) => (x.category === row.category && x.imageUrl === row.imageUrl ? { ...x, price } : x)))
                : undefined
            }
            onRemove={
              editable
                ? (gone) => setItems((prev) => prev.filter((x) => x.category !== gone.category || x.imageUrl !== gone.imageUrl))
                : undefined
            }
          />
        </div>
        {(editable || done) && (
          <div className="editor-actions">
            <div className="editor-buttons">
              {!copied && (
                <button disabled={busy || !!done} onClick={() => void keep()}>
                  임시저장
                </button>
              )}
              <button disabled={busy || !!done} className="primary" onClick={() => void (copied ? keep() : finish())}>
                저장
              </button>
            </div>
            {copied ? (
              <>
                <p>가져온 코디는 복사로 저장되며 공개할 수 없습니다</p>
                {keptNote}
              </>
            ) : (
              <>
                <div className="visibility" role="group" aria-label="공개 설정">
                  {(['HIDDEN', 'PUBLISHED'] as const).map((v) => (
                    <button key={v} type="button" aria-pressed={(done ?? 'HIDDEN') === v} disabled={busy || !done} onClick={() => void show(v)}>
                      {v === 'HIDDEN' ? '비공개' : '공개'}
                    </button>
                  ))}
                </div>
                {done ? (
                  <p role="status">
                    {done === 'PUBLISHED' ? '공개로 저장했습니다.' : '비공개로 저장했습니다.'} <Link to="/mine">내 코디 보기</Link>
                  </p>
                ) : (
                  <p className="autosave-hint">저장하면 더 수정할 수 없습니다.</p>
                )}
                {keptNote}
              </>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
