import { useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { apiPublic } from '../api/client'
import type { Outfit } from '../api/types'
import { DressUpStage } from '../components/DressUpDemo'
import OutfitThumb from '../components/OutfitThumb'
import { totalPrice, won } from '../lib/outfitSummary'
import { revealRef } from '../lib/reveal'

const STEPS = [
  { title: '옷 고르기', body: '네이버 쇼핑에서 상의, 하의, 신발을 검색해 마음에 드는 옷을 골라요.' },
  { title: '마네킹에 입히기', body: '옷을 끌어서 위치를 옮기고, 슬라이더로 크기를 맞춰 한눈에 코디를 봐요.' },
  { title: '공개하고 가져오기', body: '완성한 코디를 공개하면 다른 사람이 보고, 마음에 들면 가져가서 내 것으로 바꿔요.' },
]

const FEATURES = [
  { title: '사진 없이 바로', body: '내 사진을 올릴 필요 없이 마네킹 위에서 바로 입혀 볼 수 있어요.' },
  { title: '실제 상품 연결', body: '고른 옷은 판매 링크와 가격이 함께 저장되어 코디 하나의 총 가격도 한눈에 보여요.' },
  { title: '가져와서 내 코디로', body: '공개된 코디를 복사해 옷만 바꾸면 새 코디가 돼요.' },
]

const FAQ = [
  { q: '로그인 없이도 볼 수 있나요?', a: '공개된 코디는 누구나 둘러볼 수 있어요. 코디를 만들거나 좋아요를 누르고 가져오려면 로그인이 필요해요.' },
  { q: '옷은 어디에서 가져오나요?', a: '네이버 쇼핑 검색 결과에서 가져와요. 검색 키가 없는 환경에서는 예시 옷 9개로 체험할 수 있어요.' },
  { q: 'AI 합성도 되나요?', a: '서버에 AI 설정이 켜져 있으면 저장한 코디를 실제 사진처럼 합성해 볼 수 있어요. 꺼져 있어도 마네킹 코디는 그대로 쓸 수 있어요.' },
]

/** The first page of the site: what 코디 피팅 is and how to use it. The public feed lives at /outfits. */
export default function LandingPage() {
  const [popular, setPopular] = useState<Outfit[]>([])

  useEffect(() => {
    let cancelled = false
    apiPublic<Outfit[]>('/api/outfits/public?page=0&sort=popular')
      .then((rows) => !cancelled && setPopular(rows.slice(0, 4)))
      // The preview is a bonus; the page works without it.
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div data-testid="page-landing" className="landing">
      <section className="hero">
        <div className="hero-copy">
          <h1>
            마네킹에 입혀 보고,
            <br />
            마음에 드는 코디를
            <br />
            내 것으로.
          </h1>
          <p>옷을 고르고, 입혀 보고, 공유하는 2D 코디 피팅 서비스예요. 사진을 올리지 않아도 바로 시작할 수 있어요.</p>
          <div className="hero-actions">
            <Link to="/editor" className="btn primary">
              코디 만들기
            </Link>
            <Link to="/outfits" className="btn">
              공개 코디 둘러보기
            </Link>
          </div>
        </div>
        <DressUpStage captions />
      </section>

      <section className="band">
        <h2 ref={revealRef} className="reveal">
          이렇게 써요
        </h2>
        <ol className="steps">
          {STEPS.map((s, n) => (
            <li
              key={s.title}
              ref={revealRef}
              className="reveal"
              style={{ '--reveal-delay': `${n * 90}ms` } as CSSProperties}
            >
              <span className="step-no" aria-hidden="true">
                {n + 1}
              </span>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {popular.length > 0 && (
        <section className="band">
          <div className="band-head">
            <h2 ref={revealRef} className="reveal">
              지금 인기 있는 코디
            </h2>
            <Link to="/outfits">전체 보기</Link>
          </div>
          <ul className="outfit-grid" data-testid="landing-popular">
            {popular.map((o, n) => {
              const total = totalPrice(o.items)
              return (
                <li
                  key={o.id}
                  ref={revealRef}
                  className="outfit-card reveal"
                  style={{ '--reveal-delay': `${n * 70}ms` } as CSSProperties}
                >
                  <Link to={`/outfits/${o.id}`} className="thumb" aria-label={`${o.title} 보기`}>
                    <OutfitThumb items={o.items} />
                  </Link>
                  <div className="meta">
                    <Link to={`/outfits/${o.id}`} className="title">
                      {o.title}
                    </Link>
                    {total !== null && <p className="price">{won(total)}</p>}
                    <div className="byline">
                      <span>by {o.ownerName}</span> <span>♥ {o.likeCount}</span>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section className="band">
        <ul className="features">
          {FEATURES.map((f, n) => (
            <li
              key={f.title}
              ref={revealRef}
              className="reveal"
              style={{ '--reveal-delay': `${n * 90}ms` } as CSSProperties}
            >
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="band faq">
        <h2 ref={revealRef} className="reveal">
          자주 묻는 질문
        </h2>
        {FAQ.map((f) => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </section>

      <section className="band cta">
        <h2>지금 첫 코디를 만들어 보세요</h2>
        <Link to="/editor" className="btn primary">
          코디 만들기
        </Link>
      </section>
    </div>
  )
}
