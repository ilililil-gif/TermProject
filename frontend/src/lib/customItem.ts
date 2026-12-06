import type { CatalogItem, Category } from '../api/types'
import { CATEGORY_LABEL } from './outfitSummary'

/** Same limits as the backend (OutfitService), so a bad value is caught here instead of when the outfit is saved. */
const MAX_TITLE = 200
const MAX_URL = 1000

export interface CustomItemInput {
  title: string
  price: string
  imageUrl: string
  linkUrl: string
}

export type CustomItemResult = { item: CatalogItem } | { error: string }

/** Musinsa's product search page for a word. Opened in a new tab: the product itself is added by hand. */
export function musinsaSearchUrl(query: string, category: Category): string {
  const word = query.trim() || CATEGORY_LABEL[category]
  return `https://www.musinsa.com/search/goods?keyword=${encodeURIComponent(word)}`
}

function isHttps(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:' && value.length <= MAX_URL
  } catch {
    return false
  }
}

/** Turns what the user pasted into a catalog item that goes through the same picking flow as a searched product. */
export function buildCustomItem(category: Category, input: CustomItemInput): CustomItemResult {
  const title = input.title.trim() || `${CATEGORY_LABEL[category]} 상품`
  if (title.length > MAX_TITLE) {
    return { error: `상품명은 ${MAX_TITLE}자 이하로 입력해 주세요` }
  }
  const imageUrl = input.imageUrl.trim()
  if (!isHttps(imageUrl)) {
    return { error: '이미지 주소는 https://로 시작해야 합니다' }
  }
  const linkUrl = input.linkUrl.trim()
  if (linkUrl && (!isHttps(linkUrl))) {
    return { error: '상품 링크는 https://로 시작해야 합니다' }
  }
  const priceText = input.price.replace(/[,\s원]/g, '')
  let price: number | null = null
  if (priceText) {
    price = Number(priceText)
    if (!Number.isInteger(price) || price < 0) {
      return { error: '가격은 0 이상의 숫자로 입력해 주세요' }
    }
  }
  return {
    item: {
      id: `custom:${Date.now()}`,
      category,
      title,
      imageUrl,
      linkUrl: linkUrl || null,
      price,
      preCut: false,
      source: 'custom',
    },
  }
}
