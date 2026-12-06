import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api, ApiError } from '../api/client'
import type { CatalogItem, Category } from '../api/types'
import { getCutout } from '../lib/cutout'
import { buildCustomItem, musinsaSearchUrl, type CustomItemInput } from '../lib/customItem'
import { CATEGORIES, CATEGORY_LABEL, won } from '../lib/outfitSummary'

const EMPTY_CUSTOM: CustomItemInput = { title: '', price: '', imageUrl: '', linkUrl: '' }

interface Props {
  onPick(item: CatalogItem, cutoutUrl: string): void
}

export default function CatalogPanel({ onPick }: Props) {
  const [category, setCategory] = useState<Category>('TOP')
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<CatalogItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cuttingId, setCuttingId] = useState<string | null>(null)
  const [custom, setCustom] = useState<CustomItemInput>(EMPTY_CUSTOM)
  const [customError, setCustomError] = useState<string | null>(null)

  const search = useCallback(async (cat: Category, q: string) => {
    setError(null)
    setItems(null)
    try {
      const params = new URLSearchParams({ category: cat, query: q })
      setItems(await api<CatalogItem[]>(`/api/catalog/search?${params}`))
    } catch (e) {
      setItems([])
      setError(e instanceof ApiError ? e.message : '검색 중 오류가 발생했습니다')
    }
  }, [])

  // Show the default list when the tab changes. Typing alone does not search until the user submits.
  useEffect(() => {
    void search(category, '')
  }, [category, search])

  function submit(e: FormEvent) {
    e.preventDefault()
    void search(category, query)
  }

  function addCustom(e: FormEvent) {
    e.preventDefault()
    const result = buildCustomItem(category, custom)
    if ('error' in result) {
      setCustomError(result.error)
      return
    }
    setCustomError(null)
    setCustom(EMPTY_CUSTOM)
    void pick(result.item)
  }

  async function pick(item: CatalogItem) {
    if (cuttingId) return
    setCuttingId(item.id)
    try {
      const { url } = await getCutout({ imageUrl: item.imageUrl, preCut: item.preCut })
      onPick(item, url)
    } finally {
      setCuttingId(null)
    }
  }

  return (
    <section className="catalog-panel">
      <div role="tablist">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            role="tab"
            aria-selected={category === c}
            onClick={() => {
              setCategory(c)
              setQuery('')
            }}
          >
            {CATEGORY_LABEL[c]}
          </button>
        ))}
      </div>
      <form onSubmit={submit}>
        <input aria-label="검색어" value={query} maxLength={50} onChange={(e) => setQuery(e.target.value)} />
        <button type="submit">검색</button>
      </form>
      <a
        className="text-link shop-link"
        href={musinsaSearchUrl(query, category)}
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
          <button type="submit" disabled={cuttingId !== null}>
            {CATEGORY_LABEL[category]}에 추가
          </button>
        </form>
      </details>
      {error && <p role="alert">{error}</p>}
      {cuttingId && <p>배경 제거 중…</p>}
      {items === null && <p>불러오는 중…</p>}
      {items !== null && items.length === 0 && !error && <p>검색 결과가 없습니다</p>}
      <ul className="catalog-list">
        {(items ?? []).map((item) => (
          <li key={item.id}>
            <button aria-label={`${item.title} 선택`} disabled={cuttingId !== null} onClick={() => void pick(item)}>
              <img src={item.imageUrl} alt="" width={80} height={80} />
              <span>{item.title}</span>
              {item.price != null && <span>{won(item.price)}</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
