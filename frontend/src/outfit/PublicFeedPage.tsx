import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api, apiPublic, messageOf, type Gender, type Outfit, type Season, type Style } from '../api'
import { useAuth, useLoginGate } from '../user/auth'
import { PublicOutfitCard } from './outfitViews'
import { addItemsOfCopy } from './outfit'
import FeedFilters from './FeedFilters'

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
  // Set when a nickname was clicked: only that person's published outfits.
  const owner = /^\d+$/.test(params.get('owner') ?? '') ? params.get('owner') : null
  const [sort, setSort] = useState<Sort>('latest')
  const [genders, setGenders] = useState<Gender[]>([])
  // What is typed in the search box, and the word the list was last asked for.
  const [typed, setTyped] = useState('')
  const [word, setWord] = useState('')
  // Whether the search word is looked for in outfit titles or in the names of the clothes.
  const [by, setBy] = useState<'title' | 'item'>('title')
  const [seasons, setSeasons] = useState<Season[]>([])
  const [styles, setStyles] = useState<Style[]>([])
  const [outfits, setOutfits] = useState<Outfit[] | null>(null)
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // While a copy is being made the button is locked, so a double click cannot make two copies.
  const [copying, setCopying] = useState(false)
  // Admins also see the outfits they hid, below the feed; null while loading and for everyone else.
  const isAdmin = user?.role === 'ADMIN'
  const [hidden, setHidden] = useState<Outfit[] | null>(null)
  // Only the newest request may update the list (a slow answer for the old sort must not overwrite the new one).
  const latestRequest = useRef(0)

  const loadPage = useCallback(async (p: number, by: Sort) => {
    const request = ++latestRequest.current
    try {
      const only = owner ? `&owner=${owner}` : ''
      const search = word ? `&q=${encodeURIComponent(word)}&by=${by}` : ''
      const rows = await apiPublic<Outfit[]>(`/api/outfits/public?page=${p}&sort=${by}${only}${search}`)
      if (request !== latestRequest.current) return
      setOutfits((prev) => (p === 0 ? rows : [...(prev ?? []), ...rows]))
      setHasMore(rows.length >= PAGE_SIZE)
      setPage(p)
    } catch (e) {
      if (request !== latestRequest.current) return
      setOutfits((prev) => prev ?? [])
      setError(messageOf(e))
    }
    // Without a word, switching what to search must not reload the list.
  }, [owner, word, word && by])

  useEffect(() => {
    // Whose list is shown changes with the address, so the old cards go away while the new ones load.
    setOutfits(null)
    setError(null)
    void loadPage(0, sort)
  }, [loadPage, sort])

  useEffect(() => {
    if (!isAdmin) {
      setHidden(null)
      return
    }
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
      void loadPage(0, sort)
    } catch (e) {
      setError(messageOf(e))
    }
  }

  async function like(o: Outfit) {
    if (!requireLogin()) return
    setError(null)
    try {
      const updated = await api<Outfit>(`/api/outfits/${o.id}/like`, { method: o.likedByMe ? 'DELETE' : 'POST' })
      setOutfits((prev) => prev?.map((x) => (x.id === updated.id ? updated : x)) ?? null)
    } catch (e) {
      setError(messageOf(e))
    }
  }

  async function copy(o: Outfit) {
    if (!requireLogin()) return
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

  const shown =
    outfits?.filter(
      (o) =>
        // Any one of the chosen seasons, and any one of the chosen styles.
        (genders.length === 0 || genders.some((v) => o.genders?.includes(v))) &&
        (seasons.length === 0 || seasons.some((v) => o.seasons?.includes(v))) &&
        (styles.length === 0 || styles.some((v) => o.styles?.includes(v))),
    ) ?? null

  return (
    <div data-testid="page-public">
      <section className="feed">
      <div className="page-head">
        <div>
          <h1>
            {owner ? `${outfits?.[0]?.ownerName ?? '이 사람'}님의 코디` : '공개 코디'} <span className="count">{shown ? shown.length : 0}</span>
          </h1>
          <p className="sub">
            {owner ? <Link to="/outfits">← 모든 공개 코디 보기</Link> : '다른 사람의 코디를 둘러보고, 마음에 드는 코디는 가져가서 내 것으로 바꿔 보세요.'}
          </p>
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

      <form
        role="search"
        className="feed-search"
        onSubmit={(e) => {
          e.preventDefault()
          setWord(typed.trim())
        }}
      >
        <div className="sort" role="group" aria-label="검색 대상">
          <button type="button" className="link" aria-pressed={by === 'title'} onClick={() => setBy('title')}>
            코디
          </button>
          <button type="button" className="link" aria-pressed={by === 'item'} onClick={() => setBy('item')}>
            옷 이름
          </button>
        </div>
        <input
          type="search"
          aria-label="검색어"
          placeholder={by === 'title' ? '코디 제목 검색' : '옷 이름 검색'}
          maxLength={100}
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value)
            // Emptying the box (also with its own x) shows everything again without pressing 검색.
            if (e.target.value === '') setWord('')
          }}
        />
        <button type="submit">검색</button>
      </form>

      <FeedFilters
        genders={genders}
        seasons={seasons}
        styles={styles}
        onGenders={setGenders}
        onSeasons={setSeasons}
        onStyles={setStyles}
      />

      {error && <p role="alert">{error}</p>}
      {shown === null && <p className="empty">불러오는 중…</p>}
      {shown?.length === 0 && !error && (
        <p className="empty">
          {genders.length > 0 || seasons.length > 0 || styles.length > 0
            ? '고른 조건의 공개 코디가 없습니다'
            : word
              ? `'${word}'이(가) 들어간 코디가 없습니다`
            : '공개된 코디가 아직 없습니다'}
        </p>
      )}
      <ul className="outfit-grid">
        {shown?.map((o, n) => (
          <PublicOutfitCard key={o.id} outfit={o} delayMs={(n % 4) * 70} markNew>
            {o.ownerId !== user?.id && (
              <button className="icon heart" aria-label="좋아요" aria-pressed={o.likedByMe} onClick={() => void like(o)}>
                <Heart filled={o.likedByMe} />
              </button>
            )}
            {o.ownerId !== user?.id && (
              <div className="actions">
                <button disabled={copying} onClick={() => void copy(o)}>
                  가져오기
                </button>
              </div>
            )}
          </PublicOutfitCard>
        ))}
      </ul>
      {hasMore && (
        <button className="more" onClick={() => void loadPage(page + 1, sort)}>
          더 보기
        </button>
      )}
      {isAdmin && hidden !== null && (
        <section aria-label="숨김 처리 코디">
          <h3>숨김 처리 코디</h3>
          {hidden.length === 0 ? (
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
      )}
      </section>
    </div>
  )
}
