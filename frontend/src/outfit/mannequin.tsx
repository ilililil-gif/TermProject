import { type CSSProperties, useEffect, useState } from 'react'
import type { Category } from '../api'
import { type Placement, CATEGORY_LABEL, inCategoryOrder, totalPrice, won } from './outfit'

export type PlacedItem = { category: Category; imageUrl: string } & Placement

/** The mannequin picture, shared with the landing demo. */
export const MANNEQUIN_SRC = '/mannequin-real.png'

/** Bottom is drawn first, then shoes, then the top over both. */
const Z_INDEX: Record<Category, number> = { BOTTOM: 1, SHOES: 2, TOP: 3 }
/** Width of an item at scale 1, as a share of the canvas width. */
const BASE_WIDTH = 50

/** Where a worn item sits on the mannequin. Shared with the landing demo, which animates the same layers. */
export function wornStyle(category: Category, p: Placement): CSSProperties {
  return { left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: `${BASE_WIDTH * p.scale}%`, zIndex: Z_INDEX[category] }
}

/** Only the bundled example clothes are transparent pictures; a shop photo (with a background) would hide the mannequin. */
const fitsOnMannequin = (imageUrl: string) => imageUrl.startsWith('/demo/')

interface MannequinProps {
  items: PlacedItem[]
  /** For small previews in lists: the mannequin picture is decoration, not content. */
  decorative?: boolean
}

/** The mannequin with the example clothes (if any) worn at their stored place. Shop photos are listed beside it instead. */
export function MannequinCanvas({ items, decorative = false }: MannequinProps) {
  return (
    <div className="mannequin-wrap">
      <div
        data-testid="canvas"
        className="mannequin-canvas"
        style={{ position: 'relative', aspectRatio: '2 / 3', userSelect: 'none' }}
      >
        <img
          src={MANNEQUIN_SRC}
          alt={decorative ? '' : '마네킹'}
          draggable={false}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        />
        {items
          .filter((it) => fitsOnMannequin(it.imageUrl))
          .map((it) => (
            <img
              key={it.category}
              data-testid={`item-${it.category}`}
              src={it.imageUrl}
              alt=""
              draggable={false}
              loading={decorative ? 'lazy' : undefined}
              style={{ position: 'absolute', transform: 'translate(-50%, -50%)', ...wornStyle(it.category, it) }}
            />
          ))}
      </div>
    </div>
  )
}

/** A small, read-only picture of an outfit for lists: the clothes' own pictures side by side (top, bottoms, shoes). */
export function OutfitThumb({ items }: { items: { category: Category; imageUrl: string }[] }) {
  const ordered = inCategoryOrder(items)
  return (
    <div className="photo-strip" data-count={ordered.length}>
      {ordered.map((i) => (
        <img key={i.category} src={i.imageUrl} alt="" loading="lazy" draggable={false} />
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
            {onRemove && <button onClick={() => onRemove(i.category)}>{CATEGORY_LABEL[i.category]} 빼기</button>}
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
 * A small looping picture of what this tool does: a top, bottoms and shoes are put on the mannequin one after another.
 * Shown in the editor while nothing has been picked yet, and (with price tags) on the landing page.
 * Presentation only (bundled demo pictures).
 */
export const DEMO_LAYERS: { category: Category; imageUrl: string; x: number; y: number; scale: number; step: number; name: string; price: number }[] = [
  { category: 'BOTTOM', imageUrl: '/demo/bottom-2.png', x: 0.5, y: 0.6, scale: 0.8, step: 2, name: '베이지 슬랙스', price: 45900 },
  { category: 'SHOES', imageUrl: '/demo/shoes-2.png', x: 0.5, y: 0.915, scale: 0.42, step: 3, name: '검정 로퍼', price: 69900 },
  { category: 'TOP', imageUrl: '/demo/top-2.png', x: 0.5, y: 0.3, scale: 0.8, step: 1, name: '네이비 후드', price: 39900 },
]
const TOTAL = DEMO_LAYERS.reduce((sum, l) => sum + l.price, 0)
const STEP_MS = 1300
/** 0 = empty, 1..3 = items put on, 4 = a short pause with everything on before the loop restarts. */
const LAST_STEP = 4

/** Counts from 0 up to `target` once `on` turns true (the total tag rolling up like a register). */
function useCountUp(target: number, on: boolean, instant: boolean) {
  const [value, setValue] = useState(instant ? target : 0)
  useEffect(() => {
    if (instant) {
      setValue(target)
      return
    }
    if (!on) {
      setValue(0)
      return
    }
    const start = performance.now()
    let raf = requestAnimationFrame(function tick(now) {
      const t = Math.min((now - start) / 900, 1)
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))))
      if (t < 1) raf = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(raf)
  }, [target, on, instant])
  return value
}

/**
 * The mannequin on its own, played once. With `tags`, each item that goes on gets a price tag on a string, and a total tag
 * comes last, like in a fitting room.
 */
export function DressUpStage({ tags = false }: { tags?: boolean }) {
  const reduceMotion =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  const [step, setStep] = useState(reduceMotion ? LAST_STEP : 0)
  const [run, setRun] = useState(0)
  const total = useCountUp(TOTAL, step >= LAST_STEP, reduceMotion)

  // plays once and holds the finished outfit; "다시 보기" replays it
  useEffect(() => {
    if (reduceMotion) return
    setStep(0)
    const timer = setInterval(() => {
      setStep((s) => {
        if (s + 1 >= LAST_STEP) clearInterval(timer)
        return Math.min(s + 1, LAST_STEP)
      })
    }, STEP_MS)
    return () => clearInterval(timer)
  }, [reduceMotion, run])

  return (
    <div className={`stage${tags ? ' with-tags' : ''}`}>
      <div className="demo-canvas" aria-hidden="true">
        <img src={MANNEQUIN_SRC} alt="" draggable={false} className="base" />
        {DEMO_LAYERS.map((l) => (
          <img
            key={l.category}
            src={l.imageUrl}
            alt=""
            draggable={false}
            className={`layer${step >= l.step ? ' on' : ''}`}
            style={wornStyle(l.category, l)}
          />
        ))}
      </div>
      {tags && (
        <ul className="hang-tags" aria-hidden="true">
          {DEMO_LAYERS.map((l) => (
            <li key={l.category} className={step >= l.step ? 'on' : undefined} style={{ top: `${l.y * 100 - 8}%` }}>
              <span className="tag-name">{l.name}</span>
              <span className="tag-price">{won(l.price)}</span>
            </li>
          ))}
          <li className={`total${step >= LAST_STEP ? ' on' : ''}`} style={{ top: '104%' }}>
            <span className="tag-name">합계</span>
            <span className="tag-price">{won(total)}</span>
          </li>
        </ul>
      )}
      {tags && !reduceMotion && step >= LAST_STEP && (
        <button type="button" className="link replay" onClick={() => setRun((r) => r + 1)}>
          다시 보기
        </button>
      )}
    </div>
  )
}

export function DressUpDemo() {
  return (
    <div className="demo">
      <DressUpStage />
      <p>
        상의, 하의, 신발을 골라 보세요.
        <br />
        마네킹과 옷 사진, 가격 합계가 함께 보여요.
      </p>
    </div>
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
