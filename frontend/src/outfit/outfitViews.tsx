import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Category, Outfit } from '../api'
import { CATEGORY_LABEL, inCategoryOrder, isNew, totalPrice, won } from './outfit'

/** A small, read-only picture of an outfit for lists: the clothes' own pictures side by side (top, bottoms, shoes). */
export function OutfitThumb({
  items,
  eager = false,
}: {
  items: { category: Category; imageUrl: string }[]
  /** For the main picture of a page: load at once instead of when scrolled near. */
  eager?: boolean
}) {
  const ordered = inCategoryOrder(items)
  return (
    <div className="photo-strip" data-count={ordered.length}>
      {ordered.map((i) => (
        <img key={i.category} src={i.imageUrl} alt="" loading={eager ? undefined : 'lazy'} draggable={false} />
      ))}
    </div>
  )
}

interface InfoItem {
  category: Category
  title: string
  imageUrl: string
  linkUrl?: string | null
  price?: number | null
}

interface OutfitInfoProps {
  items: InfoItem[]
  /** Given in the editor: each row gets a button that takes the item out of the outfit. */
  onRemove?(category: Category): void
}

/** The clothes of an outfit as their own pictures, with where to buy them: one row per item and the total. */
export function OutfitInfo({ items, onRemove }: OutfitInfoProps) {
  if (items.length === 0) return null
  const rows = inCategoryOrder(items)
  const total = totalPrice(rows)
  return (
    <section className="outfit-info" aria-label="코디 정보">
      <h3>코디 정보</h3>
      <ul>
        {rows.map((i) => (
          <li key={i.category}>
            <img src={i.imageUrl} alt={i.title} loading="lazy" />
            <div className="detail">
              <span className="kind">{CATEGORY_LABEL[i.category]}</span>
              <span className="name">{i.title}</span>
              {i.price != null && <span className="price">{won(i.price)}</span>}
              {i.linkUrl ? (
                <a href={i.linkUrl} target="_blank" rel="noopener noreferrer">
                  상품 보기
                </a>
              ) : (
                <span className="none">링크 없음</span>
              )}
            </div>
            {onRemove && <button aria-label={`${CATEGORY_LABEL[i.category]} 삭제`} onClick={() => onRemove(i.category)}>삭제</button>}
          </li>
        ))}
      </ul>
      {total !== null && (
        <p className="total">
          합계 <strong>{won(total)}</strong>
        </p>
      )}
    </section>
  )
}

/**
 * Scroll reveal: elements with the "reveal" class fade in the first time they scroll into view.
 * Pass revealRef as a ref callback. Without IntersectionObserver (old browsers, tests) the element is shown at once.
 */
let observer: IntersectionObserver | null = null

function getObserver(): IntersectionObserver | null {
  if (typeof IntersectionObserver === 'undefined') return null
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in')
          observer?.unobserve(entry.target)
        }
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
  )
  return observer
}

export function revealRef(el: HTMLElement | null): (() => void) | undefined {
  if (!el) return undefined
  const io = getObserver()
  if (io) io.observe(el)
  else el.classList.add('in')
  return () => io?.unobserve(el)
}

/**
 * A public outfit in a list (landing page, feed): picture, title, total price, owner and likes. `children`, such as a
 * like button or actions, go at the end of the card.
 */
export function PublicOutfitCard({
  outfit,
  delayMs,
  markNew = false,
  children,
}: {
  outfit: Outfit
  /** When the card fades in, so a row of cards comes in one after the other. */
  delayMs: number
  markNew?: boolean
  children?: ReactNode
}) {
  const total = totalPrice(outfit.items)
  const href = `/outfits/${outfit.id}`
  return (
    <li
      ref={revealRef}
      style={{ '--reveal-delay': `${delayMs}ms` } as CSSProperties}
      data-testid={`outfit-${outfit.id}`}
      className="outfit-card reveal"
    >
      <Link to={href} className="thumb" aria-label={`${outfit.title} 보기`} tabIndex={-1}>
        <OutfitThumb items={outfit.items} />
        {markNew && isNew(outfit.createdAt) && <span className="tag">NEW</span>}
      </Link>
      <div className="meta">
        <Link to={href} className="title">
          {outfit.title}
        </Link>
        {total !== null && <p className="price">{won(total)}</p>}
        <div className="byline">
          <span>by {outfit.ownerName}</span> <span>♥ {outfit.likeCount}</span>
        </div>
      </div>
      {children}
    </li>
  )
}
