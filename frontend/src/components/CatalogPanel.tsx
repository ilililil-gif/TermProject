import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api, ApiError } from '../api/client'
import type { CatalogItem, Category } from '../api/types'
import { getCutout } from '../lib/cutout'

const TABS: { category: Category; label: string }[] = [
  { category: 'TOP', label: '상의' },
  { category: 'BOTTOM', label: '하의' },
  { category: 'SHOES', label: '신발' },
]

interface Props {
  onPick(item: CatalogItem, cutoutUrl: string): void
}

export default function CatalogPanel({ onPick }: Props) {
  const [category, setCategory] = useState<Category>('TOP')
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<CatalogItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cuttingId, setCuttingId] = useState<string | null>(null)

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
        {TABS.map((t) => (
          <button
            key={t.category}
            role="tab"
            aria-selected={category === t.category}
            onClick={() => {
              setCategory(t.category)
              setQuery('')
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      <form onSubmit={submit}>
        <input aria-label="검색어" value={query} maxLength={50} onChange={(e) => setQuery(e.target.value)} />
        <button type="submit">검색</button>
      </form>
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
              {item.price != null && <span>{item.price.toLocaleString()}원</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
