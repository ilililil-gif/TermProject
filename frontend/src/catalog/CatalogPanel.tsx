import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, messageOf, type CatalogItem, type Category } from '../api'
import { buildCustomItem, musinsaProductLink, forgetCustomItem, hideExampleItem, loadCustomItems, loadHiddenItemIds, showHiddenItems, musinsaSearchUrl, rememberCustomItem, type CustomItemInput, CATEGORIES, CATEGORY_LABEL, won } from '../outfit/outfit'

const EMPTY_CUSTOM: CustomItemInput = { title: '', price: '', imageUrl: '', linkUrl: '' }

interface Props {
  /** The signed-in account: what is added or hidden here is kept per account. */
  owner: number
  onPick(item: CatalogItem): void
  /** The kinds that have a piece picked; the others are "자유 복장". */
  picked?: Category[]
  /** The "자유 복장" card: take that kind's piece out again. */
  onFree?(category: Category): void
}

type Tab = Category | 'ALL'

/** The kinds a person can leave open; accessories are simply left out. */
const CAN_BE_FREE: Tab[] = ['TOP', 'BOTTOM', 'SHOES']


export default function CatalogPanel({ owner, onPick, picked = [], onFree }: Props) {
  const [tab, setTab] = useState<Tab>('ALL')
  // Which kind an added picture becomes while "전체" is open.
  const [addAs, setAddAs] = useState<Category>('TOP')
  const category = tab === 'ALL' ? addAs : tab
  const [items, setItems] = useState<CatalogItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [custom, setCustom] = useState<CustomItemInput>(EMPTY_CUSTOM)
  const [customError, setCustomError] = useState<string | null>(null)
  // Whether adding also has the AI cut this kind of garment out of the photo, and the wait for that.
  const [cutOut, setCutOut] = useState(true)
  const [cutting, setCutting] = useState(false)
  // What the user added by hand is listed above the example items of its category.
  const [added, setAdded] = useState<CatalogItem[]>(() => loadCustomItems(owner))
  // Example items deleted here are only hidden in this browser.
  const [hidden, setHidden] = useState<string[]>(() => loadHiddenItemIds(owner))

  // The example items of the chosen tab. They never change while the page is open, so each tab loads once.
  const loaded = useRef<Partial<Record<Category, CatalogItem[]>>>({})
  useEffect(() => {
    let cancelled = false
    setError(null)
    const wanted = tab === 'ALL' ? CATEGORIES : [tab]
    // "전체" is every kind together; an item listed under two of them shows once.
    const together = () => [...new Map(wanted.flatMap((c) => loaded.current[c] ?? []).map((i) => [i.id, i])).values()]
    const missing = wanted.filter((c) => !loaded.current[c])
    setItems(missing.length === 0 ? together() : null)
    if (missing.length === 0) return
    Promise.all(
      missing.map((c) =>
        api<CatalogItem[]>(`/api/catalog/items?category=${c}`).then((list) => {
          loaded.current[c] = list
        }),
      ),
    )
      .then(() => !cancelled && setItems(together()))
      .catch((e) => {
        if (cancelled) return
        setItems([])
        setError(messageOf(e))
      })
    return () => {
      cancelled = true
    }
  }, [tab])

  const autoLink = musinsaProductLink(custom.imageUrl) !== null

  async function addCustom(e: FormEvent) {
    e.preventDefault()
    // The link field is not shown for a Musinsa picture, so whatever was typed there before does not count.
    // Everything is checked before the AI is asked, so a typo costs nothing.
    const result = buildCustomItem(category, autoLink ? { ...custom, linkUrl: '' } : custom)
    if ('error' in result) {
      setCustomError(result.error)
      return
    }
    setCustomError(null)
    let item = result.item
    if (cutOut) {
      setCutting(true)
      try {
        const made = await api<{ imageUrl: string }>('/api/ai/cutout', {
          method: 'POST',
          json: { imageUrl: item.imageUrl, category: item.category },
        })
        item = { ...item, imageUrl: made.imageUrl }
      } catch (err) {
        setCustomError(messageOf(err))
        return
      } finally {
        setCutting(false)
      }
    }
    setCustom(EMPTY_CUSTOM)
    setAdded(rememberCustomItem(owner, item))
    onPick(item)
  }

  const listed = [
    ...added.filter((i) => tab === 'ALL' || i.category === tab),
    ...(items ?? []).filter((i) => !hidden.includes(i.id)),
  ]

  function remove(item: CatalogItem) {
    if (item.source === 'custom') setAdded(forgetCustomItem(owner, item.id))
    else setHidden(hideExampleItem(owner, item.id))
  }

  return (
    <section className="catalog-panel">
      <a
        className="btn shop-link"
        href={tab === 'ALL' ? 'https://www.musinsa.com/' : musinsaSearchUrl(tab)}
        target="_blank"
        rel="noopener noreferrer"
      >
        무신사에서 찾기
      </a>
      <div role="tablist">
        {(['ALL', ...CATEGORIES] as Tab[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>
            {t === 'ALL' ? '전체' : CATEGORY_LABEL[t]}
          </button>
        ))}
      </div>
      <details className="custom-add">
        <summary>이미지 주소로 상품 추가</summary>
        <form onSubmit={addCustom}>
          {tab === 'ALL' && (
            <label>
              종류
              <select value={addAs} onChange={(e) => setAddAs(e.target.value as Category)}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABEL[c]}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            이미지 주소
            <input
              placeholder="https://"
              value={custom.imageUrl}
              onChange={(e) => {
                setCustom({ ...custom, imageUrl: e.target.value })
                // an error about the old address must not stay under the new one
                setCustomError(null)
              }}
            />
          </label>
          <label>
            상품명
            <input value={custom.title} maxLength={200} onChange={(e) => setCustom({ ...custom, title: e.target.value })} />
          </label>
          <label>
            가격
            <input inputMode="numeric" value={custom.price} onChange={(e) => setCustom({ ...custom, price: e.target.value })} />
          </label>
          {autoLink ? (
            <p className="auto-link">상품 링크는 자동으로 붙습니다.</p>
          ) : (
            custom.imageUrl.trim() !== '' && (
              <label>
                상품 링크
                <input placeholder="https://" value={custom.linkUrl} onChange={(e) => setCustom({ ...custom, linkUrl: e.target.value })} />
              </label>
            )
          )}
          {customError && <p role="alert">{customError}</p>}
          <label className="cut-option">
            <input type="checkbox" checked={cutOut} onChange={(e) => setCutOut(e.target.checked)} />
            AI로 {CATEGORY_LABEL[category]}만 누끼 따기
          </label>
          <p className="hint">{cutOut ? '추가할 때마다 요금이 발생하고 하루 AI 횟수에 포함됩니다.' : '사진을 그대로 사용합니다.'}</p>
          <button type="submit" disabled={cutting}>
            {cutting ? '누끼 따는 중… (최대 1분)' : `${CATEGORY_LABEL[category]}에 추가`}
          </button>
        </form>
      </details>
      {error && <p role="alert">{error}</p>}
      {items === null && <p>불러오는 중…</p>}
      {items !== null && listed.length === 0 && !error && (
        <div className="catalog-empty">
          <p>상품이 없습니다</p>
        </div>
      )}
      <ul className="catalog-list">
        {CAN_BE_FREE.includes(tab) && items !== null && (
          <li>
            <button type="button" className="free-card" aria-pressed={!picked.includes(category)} onClick={() => onFree?.(category)}>
              <strong>자유 복장</strong>
              <span>아무 {CATEGORY_LABEL[category]}나</span>
            </button>
          </li>
        )}
        {listed.map((item) => (
          <li key={item.id}>
            <button aria-label={`${item.title} 선택`} onClick={() => onPick(item)}>
              <img src={item.imageUrl} alt="" width={80} height={80} />
              <span>{item.title}</span>
              {item.price != null && <span>{won(item.price)}</span>}
            </button>
            <button className="remove" aria-label={`${item.title} 삭제`} onClick={() => remove(item)}>
              ×
            </button>
          </li>
        ))}
      </ul>
      {hidden.length > 0 && (
        <button className="link show-hidden" onClick={() => setHidden(showHiddenItems(owner))}>
          숨긴 디폴트 예시상품 {hidden.length}개 다시 보기
        </button>
      )}
    </section>
  )
}
