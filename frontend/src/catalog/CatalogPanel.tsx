import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, messageOf, type CatalogItem, type Category } from '../api'
import { buildCustomItem, forgetCustomItem, hideExampleItem, loadCustomItems, loadHiddenItemIds, showHiddenItems, musinsaSearchUrl, rememberCustomItem, type CustomItemInput, CATEGORIES, CATEGORY_LABEL, won } from '../outfit/outfit'

const EMPTY_CUSTOM: CustomItemInput = { title: '', price: '', imageUrl: '', linkUrl: '' }

interface Props {
  onPick(item: CatalogItem): void
}

export default function CatalogPanel({ onPick }: Props) {
  const [category, setCategory] = useState<Category>('TOP')
  const [items, setItems] = useState<CatalogItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [custom, setCustom] = useState<CustomItemInput>(EMPTY_CUSTOM)
  const [customError, setCustomError] = useState<string | null>(null)
  // What the user added by hand is listed above the example items of its category.
  const [added, setAdded] = useState<CatalogItem[]>(loadCustomItems)
  // Example items deleted here are only hidden in this browser.
  const [hidden, setHidden] = useState<string[]>(loadHiddenItemIds)

  // The example items of the chosen tab. They never change while the page is open, so each tab loads once.
  const loaded = useRef<Partial<Record<Category, CatalogItem[]>>>({})
  useEffect(() => {
    let cancelled = false
    setError(null)
    const known = loaded.current[category]
    setItems(known ?? null)
    if (known) return
    api<CatalogItem[]>(`/api/catalog/items?category=${category}`)
      .then((list) => {
        loaded.current[category] = list
        if (!cancelled) setItems(list)
      })
      .catch((e) => {
        if (cancelled) return
        setItems([])
        setError(messageOf(e))
      })
    return () => {
      cancelled = true
    }
  }, [category])

  function addCustom(e: FormEvent) {
    e.preventDefault()
    const result = buildCustomItem(category, custom)
    if ('error' in result) {
      setCustomError(result.error)
      return
    }
    setCustomError(null)
    setCustom(EMPTY_CUSTOM)
    setAdded(rememberCustomItem(result.item))
    onPick(result.item)
  }

  const listed = [...added.filter((i) => i.category === category), ...(items ?? []).filter((i) => !hidden.includes(i.id))]

  function remove(item: CatalogItem) {
    if (item.source === 'custom') setAdded(forgetCustomItem(item.id))
    else setHidden(hideExampleItem(item.id))
  }

  return (
    <section className="catalog-panel">
      <div role="tablist">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            role="tab"
            aria-selected={category === c}
            onClick={() => setCategory(c)}
          >
            {CATEGORY_LABEL[c]}
          </button>
        ))}
      </div>
      <a
        className="text-link shop-link"
        href={musinsaSearchUrl(category)}
        target="_blank"
        rel="noopener noreferrer"
      >
        무신사에서 찾기
      </a>
      <details className="custom-add">
        <summary>이미지 주소로 상품 추가</summary>
        <form onSubmit={addCustom}>
          <label>
            이미지 주소
            <input
              placeholder="https://"
              value={custom.imageUrl}
              onChange={(e) => setCustom({ ...custom, imageUrl: e.target.value })}
            />
          </label>
          <details className="custom-more">
            <summary>상품명, 가격, 링크 입력 (선택)</summary>
            <label>
              상품명 (비워 두면 이름이 자동으로 붙어요)
              <input value={custom.title} maxLength={200} onChange={(e) => setCustom({ ...custom, title: e.target.value })} />
            </label>
            <label>
              가격
              <input
                inputMode="numeric"
                value={custom.price}
                onChange={(e) => setCustom({ ...custom, price: e.target.value })}
              />
            </label>
            <label>
              상품 링크
              <input
                placeholder="https://"
                value={custom.linkUrl}
                onChange={(e) => setCustom({ ...custom, linkUrl: e.target.value })}
              />
            </label>
          </details>
          {customError && <p role="alert">{customError}</p>}
          <button type="submit">
            {CATEGORY_LABEL[category]}에 추가
          </button>
        </form>
      </details>
      {error && <p role="alert">{error}</p>}
      {items === null && <p>불러오는 중…</p>}
      {items !== null && listed.length === 0 && !error && <p>상품이 없습니다</p>}
      <ul className="catalog-list">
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
        <button className="link show-hidden" onClick={() => setHidden(showHiddenItems())}>
          숨긴 예시 상품 {hidden.length}개 다시 보기
        </button>
      )}
    </section>
  )
}
