export type Category = 'TOP' | 'BOTTOM' | 'SHOES'
export type OutfitStatus = 'DRAFT' | 'PUBLISHED' | 'HIDDEN'
export type Role = 'USER' | 'ADMIN'

export interface User {
  id: number
  username: string
  role: Role
}

export interface LoginResponse {
  token: string
  user: User
}

export interface OutfitItem {
  id?: number
  category: Category
  title: string
  imageUrl: string
  linkUrl: string | null
  price: number | null
  x: number
  y: number
  scale: number
}

export interface Outfit {
  id: number
  title: string
  status: OutfitStatus
  ownerId: number
  ownerName: string
  items: OutfitItem[]
  likeCount: number
  likedByMe: boolean
  createdAt: string
}

export interface CatalogItem {
  id: string
  category: Category
  title: string
  imageUrl: string
  linkUrl: string | null
  price: number | null
  preCut: boolean
  source: 'naver' | 'demo' | 'custom'
}

export interface AiStatus {
  enabled: boolean
  dailyLimit: number
  remainingToday: number
}

export interface AiPreviewResult {
  mimeType: string
  imageBase64: string
  remainingToday: number
}
