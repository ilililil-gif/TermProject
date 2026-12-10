import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Category, Outfit } from '../api'
import { CATEGORIES, CATEGORY_LABEL, inCategoryOrder, isNew, madeOn, totalPrice, won } from './outfit'
import { Tags } from './tags'

/** A small, read-only picture of an outfit for lists: the clothes' own pictures side by side (top, bottoms, shoes). */
export function OutfitThumb({
  items,
  eager = false,
}: {
  items: { category: Category; imageUrl: string }[]
  /** For the main picture of a page: load at once instead of when scrolled near. */
  eager?: boolean
}) {
  // A list card stays readable with the clothes and one accessory; the outfit's own page shows everything.
  const all = inCategoryOrder(items)
  const ordered = eager ? all : all.slice(0, all.filter((i) => i.category !== 'ACCESSORY').length + 1)
  return (
    <div className="photo-strip" data-count={ordered.length}>
      {ordered.map((i) => (
        <img key={`${i.category}:${i.imageUrl}`} src={i.imageUrl} alt="" loading={eager ? undefined : 'lazy'} draggable={false} />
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
  onRemove?(item: InfoItem): void
  /** Given in the editor: the price can be typed on the row, and the total follows each keystroke. */
  onPrice?(item: InfoItem, price: number | undefined): void
  /** For a finished outfit on its own page: say which kinds were left open ("자유"). */
  showFree?: boolean
  /** While composing: the total is always there, 0원 before anything is priced. */
  alwaysTotal?: boolean
}

/** The clothes of an outfit as their own pictures, with where to buy them: one row per item and the total. */
export function OutfitInfo({ items, onRemove, onPrice, showFree = false, alwaysTotal = false }: OutfitInfoProps) {
  if (items.length === 0 && !showFree && !alwaysTotal) return null
  const rows = inCategoryOrder(items)
  const total = totalPrice(rows)
  const free = showFree ? CATEGORIES.filter((c) => c !== 'ACCESSORY' && !rows.some((i) => i.category === c)) : []
  return (
    <section className="outfit-info" aria-label="코디 정보">
      <h3>코디 정보</h3>
      <ul>
        {rows.map((i) => (
          <li key={`${i.category}:${i.imageUrl}`}>
            <img src={i.imageUrl} alt={i.title} loading="lazy" />
            <div className="detail">
              <span className="kind">{CATEGORY_LABEL[i.category]}</span>
              <span className="name">{i.title}</span>
              {onPrice ? (
                <span className="price-edit">
                  <input
                    aria-label={`${CATEGORY_LABEL[i.category]}${i.category === 'ACCESSORY' ? ` ${i.title}` : ''} 가격`}
                    inputMode="numeric"
                    placeholder="가격"
                    value={i.price?.toLocaleString('ko-KR') ?? ''}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 9)
                      onPrice(i, digits ? Number(digits) : undefined)
                    }}
                  />
                  원
                </span>
              ) : (
                i.price != null && <span className="price">{won(i.price)}</span>
              )}
              {i.linkUrl ? (
                <a href={i.linkUrl} target="_blank" rel="noopener noreferrer">
                  상품 보기
                </a>
              ) : (
                <span className="none">링크 없음</span>
              )}
            </div>
            {onRemove && (
              <button
                aria-label={`${CATEGORY_LABEL[i.category]}${i.category === 'ACCESSORY' ? ` ${i.title}` : ''} 삭제`}
                onClick={() => onRemove(i)}
              >
                삭제
              </button>
            )}
          </li>
        ))}
        {free.map((c) => (
          <li key={c} className="free">
            <div className="detail">
              <span className="kind">{CATEGORY_LABEL[c]}</span>
              <span className="name">자유</span>
              <span className="none">아무 {CATEGORY_LABEL[c]}나 잘 어울려요</span>
            </div>
          </li>
        ))}
        {showFree && !rows.some((i) => i.category === 'ACCESSORY') && (
          <li className="free">
            <div className="detail">
              <span className="kind">{CATEGORY_LABEL.ACCESSORY}</span>
              <span className="name">없음</span>
            </div>
          </li>
        )}
      </ul>
      {(total !== null || alwaysTotal) && (
        <p className="total">
          합계 <strong>{won(total ?? 0)}</strong>
        </p>
      )}
    </section>
  )
}

/** When an outfit was made, as a date. `label` goes in front where the date stands alone ("만든 날 2026.12.05"). */
export function MadeOn({ createdAt, label = false }: { createdAt: string; label?: boolean }) {
  const day = madeOn(createdAt)
  if (!day) return null
  return (
    <time dateTime={createdAt} className="made-on" title="만든 날">
      {label ? `만든 날 ${day}` : day}
    </time>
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

/** The owner's nickname, leading to everything that person has published. */
export function OwnerLink({ outfit }: { outfit: Pick<Outfit, 'ownerId' | 'ownerName'> }) {
  return (
    <Link to={`/outfits?owner=${outfit.ownerId}`} className="owner-link">
      {outfit.ownerName}
    </Link>
  )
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
          <span>
            by <OwnerLink outfit={outfit} />
          </span>{' '}
          <span>♥ {outfit.likeCount}</span>{' '}
          <MadeOn createdAt={outfit.createdAt} />
        </div>
        <Tags genders={outfit.genders} seasons={outfit.seasons} styles={outfit.styles} />
      </div>
      {children}
    </li>
  )
}
