import { useEffect, useState } from 'react'
import type { Category } from './api'
import { CATEGORY_LABEL, won } from './outfit/outfit'

/**
 * The landing page's look, top first, and a photo of the mannequin wearing it. A copy of example products the server also
 * has (DataSeeder.TOP2/BOTTOM/SHOES): the landing page is public and the catalog API needs a login. Change both together.
 */
export const HERO_PIECES: { category: Category; imageUrl: string; name: string; price: number; link: string }[] = [
  {
    category: 'TOP',
    imageUrl: '/demo/top2.webp',
    name: '부클 래글런 크롭 라운드 니트 OATMEAL',
    price: 49820,
    link: 'https://www.musinsa.com/products/5507292',
  },
  {
    category: 'BOTTOM',
    imageUrl: '/demo/bottom.png',
    name: '다이브인 루즈드 와이드 플레어 데님 팬츠',
    price: 109000,
    link: 'https://www.musinsa.com/products/7242243',
  },
  {
    category: 'SHOES',
    imageUrl: '/demo/shoes.png',
    name: '킨치 PIMO 샌드',
    price: 134250,
    link: 'https://www.musinsa.com/products/5110946',
  },
]
const HERO_WORN_SRC = '/look/worn.webp'
const HERO_TOTAL = HERO_PIECES.reduce((sum, p) => sum + p.price, 0)
const HERO_WORN_ALT = `마네킹이 입은 옷: ${HERO_PIECES.map((p) => p.name).join(', ')}`

/** Where the pictures come from: each product's own Musinsa page, small in a corner of the hero. */
export function HeroCredits() {
  return (
    <aside className="hero-credits" aria-label="옷 사진 출처">
      <p>옷 사진 출처 · 무신사</p>
      <ul>
        {HERO_PIECES.map((p) => (
          <li key={p.category}>
            <a href={p.link} className="text-link" target="_blank" rel="noopener noreferrer">
              {p.name}
            </a>
          </li>
        ))}
      </ul>
    </aside>
  )
}

/** When each card comes in (top, bottoms, shoes), and when the three give way to the dressed mannequin. */
const PIECE_AT_MS = [300, 1000, 1700]
const WORN_AT_MS = 3200

/**
 * The top of the landing page: the look's top, bottoms and shoes as photo cards, which then give way to the mannequin
 * wearing them, with the total. Shows the dressed mannequin right away when motion is reduced.
 */
export default function HeroLook() {
  const [reduceMotion] = useState(
    () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  /** 0 = nothing yet, 1..3 = cards shown so far, 4 = the cards are gone and the mannequin wears them. */
  const [step, setStep] = useState(reduceMotion ? 4 : 0)
  const [run, setRun] = useState(0)
  const worn = step >= 4

  useEffect(() => {
    if (reduceMotion) return
    const timers = [...PIECE_AT_MS, WORN_AT_MS].map((ms, n) => setTimeout(() => setStep(n + 1), ms))
    return () => timers.forEach(clearTimeout)
  }, [reduceMotion, run])

  return (
    <div className={`hero-look${worn ? ' worn' : ''}`} data-testid="hero-look">
      <ul className="look-pieces" aria-label="오늘의 조합" aria-hidden={worn}>
        {HERO_PIECES.map((l, n) => (
          <li key={l.category} className={step > n ? 'on' : undefined}>
            {n > 0 && (
              <span className="plus" aria-hidden="true">
                +
              </span>
            )}
            <figure>
              <div className="piece-photo">
                <img src={l.imageUrl} alt={l.name} draggable={false} />
              </div>
              <figcaption>
                <span className="piece-category">{CATEGORY_LABEL[l.category]}</span>
                <span className="piece-name">{l.name}</span>
                <span className="piece-price">{won(l.price)}</span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
      <figure className="look-result" aria-hidden={!worn}>
        <img className="look-worn" src={HERO_WORN_SRC} alt={HERO_WORN_ALT} fetchPriority="low" />
        <figcaption>
          합계 <strong>{won(HERO_TOTAL)}</strong>
          {!reduceMotion && (
            <button
              type="button"
              className="link replay"
              tabIndex={worn ? undefined : -1}
              onClick={() => {
                setStep(0)
                setRun((r) => r + 1)
              }}
            >
              다시 보기
            </button>
          )}
        </figcaption>
      </figure>
    </div>
  )
}

