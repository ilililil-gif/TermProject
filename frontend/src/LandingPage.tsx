import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiPublic, type Outfit } from './api'
import HeroLook, { HERO_PIECES, HeroCredits } from './HeroLook'
import { OutfitThumb, PublicOutfitCard } from './outfit/outfitViews'

const STEPS = [
  { title: '옷 고르기', body: '마음에 드는 옷의 이미지 주소를 붙여 넣으면 상의, 하의, 신발로 담겨요. 가격과 판매 링크도 함께 저장할 수 있어요.' },
  { title: '한 벌로 모아 보기', body: '고른 상의, 하의, 신발이 사진으로 나란히 놓이고, 가격 합계와 상품 링크가 함께 정리돼요.' },
  { title: '공개하고 가져오기', body: '공개한 코디는 다른 사람이 보고 좋아요를 누르고, 마음에 들면 복사해 옷만 바꿔 내 코디로 만들 수 있어요. 가져온 코디는 공개할 수 없어요.' },
]

const FAQ = [
  { q: '로그인 없이도 볼 수 있나요?', a: '공개된 코디는 누구나 둘러볼 수 있어요. 코디를 만들거나 좋아요를 누르고 가져오려면 로그인이 필요해요.' },
  { q: '옷은 어디에서 가져오나요?', a: '쇼핑몰에서 찾은 옷의 이미지 주소를 붙여 넣어 추가해요. 바로 체험해 보고 싶다면 무신사 예시 상품(상의, 하의, 신발 하나씩)을 쓸 수 있어요.' },
  { q: 'AI 체형 피팅도 되나요?', a: '서버에 AI 설정이 켜져 있으면 저장한 코디를 마네킹이 입은 사진으로 피팅해 볼 수 있어요. 내 정보에 나·가족·친구의 체형을 5개까지 저장하면 그 비율의 사람 모양에 입혀 볼 수도 있어요. 꺼져 있어도 코디 만들기와 공유는 그대로 쓸 수 있어요.' },
]

/** The first page of the site: what 코디 피팅 is and how to use it. The public feed lives at /outfits. */
export default function LandingPage() {
  const [popular, setPopular] = useState<Outfit[]>([])

  useEffect(() => {
    let cancelled = false
    apiPublic<Outfit[]>('/api/outfits/public?page=0&sort=popular')
      .then((rows) => !cancelled && setPopular(rows.slice(0, 5)))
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
            <span>사기 전에,</span>
            <span>먼저 입혀 보세요.</span>
          </h1>
          <p>상의 하나, 하의 하나, 신발 하나. 한 벌로 모아 보고 총 가격까지 한 번에 확인하세요.</p>
          <div className="hero-actions">
            <Link to="/editor" className="btn primary">
              코디 만들기
            </Link>
            <Link to="/outfits" className="text-link">
              다른 사람 코디 구경하기
            </Link>
          </div>
        </div>
        <HeroLook />
        <HeroCredits />
      </section>

      {popular.length > 0 && (
        <section className="band">
          <div className="band-head">
            <h2>지금 인기 있는 코디</h2>
            <Link to="/outfits">전체 보기</Link>
          </div>
          <ul className="outfit-grid lookbook" data-testid="landing-popular">
            {popular.map((o, n) => (
              <PublicOutfitCard key={o.id} outfit={o} delayMs={n * 70} />
            ))}
          </ul>
        </section>
      )}

      <section className="band">
        <h2>피팅룸 이용법</h2>
        <ol className="steps">
          {STEPS.map((s, n) => (
            <li key={s.title}>
              <span className="step-no" aria-hidden="true">
                {n + 1}
              </span>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="band faq">
        <h2>물어보세요</h2>
        {FAQ.map((f) => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </section>

      <section className="cta">
        <div className="cta-figure" aria-hidden="true">
          <OutfitThumb items={HERO_PIECES} />
        </div>
        <div>
          <h2>첫 코디부터 입혀 보세요</h2>
          <Link to="/editor" className="btn primary">
            코디 만들기
          </Link>
        </div>
      </section>
    </div>
  )
}
