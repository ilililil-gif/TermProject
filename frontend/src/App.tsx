import { Link, Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router-dom'
import { AuthProvider, useAuth } from './AuthContext'
import RequireAuth from './RequireAuth'
import LoginPage from './pages/LoginPage'
import SignupPage from './pages/SignupPage'
import MyOutfitsPage from './pages/MyOutfitsPage'
import LandingPage from './pages/LandingPage'
import PublicFeedPage from './pages/PublicFeedPage'
import OutfitEditorPage from './pages/OutfitEditorPage'
import OutfitViewPage from './pages/OutfitViewPage'
import { draftStore } from './lib/draftStore'
import { loginUrl } from './lib/returnTo'
import { CATEGORIES, CATEGORY_LABEL, parseCategory } from './lib/outfitSummary'

const isAuthPage = (pathname: string) => pathname === '/login' || pathname === '/signup'

/** Filters the public feed by what the outfits contain. */
function CategoryStrip() {
  const location = useLocation()
  const [params] = useSearchParams()
  const onFeed = location.pathname === '/outfits'
  const active = onFeed ? parseCategory(params.get('category')) : null
  if (!onFeed) {
    return (
      <nav className="category-strip" aria-label="둘러보기">
        <Link to="/outfits">공개 코디</Link>
      </nav>
    )
  }
  return (
    <nav className="category-strip" aria-label="종류">
      <Link to="/outfits" aria-current={onFeed && !active ? 'page' : undefined}>
        전체
      </Link>
      {CATEGORIES.map((c) => (
        <Link key={c} to={`/outfits?category=${c}`} aria-current={active === c ? 'page' : undefined}>
          {CATEGORY_LABEL[c]}
        </Link>
      ))}
    </nav>
  )
}

function Layout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  // After logging in from the header, come back to the page the visitor was looking at.
  const here = isAuthPage(location.pathname) ? '/' : location.pathname + location.search
  // The page fades in when the section changes; /editor -> /editor/7 stays one section (no remount).
  const section = location.pathname.split('/')[1] ?? ''
  // The landing page and the feed lay out their own full-width sections; the other pages sit in a padded column.
  const wide = location.pathname === '/' || location.pathname === '/outfits'
  return (
    <>
      <a href="#main" className="skip-link">
        본문 바로가기
      </a>
      <header className="app-header">
        <Link to="/" className="logo">
          코디 피팅
        </Link>
        <CategoryStrip />
        <div className="header-actions">
          <Link to="/editor" className="btn primary">
            코디 만들기
          </Link>
          {user ? (
            <>
              <Link to="/mine">내 코디</Link>
              <span className="name">{user.username}</span>
              <button
                onClick={() => {
                  draftStore.clearAll()
                  void logout()
                }}
              >
                로그아웃
              </button>
            </>
          ) : (
            <Link to={loginUrl(here)} className="btn">
              로그인
            </Link>
          )}
        </div>
        <span hidden data-testid="location">
          {location.pathname + location.search}
        </span>
      </header>
      <main id="main" tabIndex={-1}>
        <div key={section} className={wide ? 'page-wide' : 'page'}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/outfits" element={<PublicFeedPage />} />
            <Route path="/outfits/:id" element={<OutfitViewPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/mine" element={<RequireAuth><MyOutfitsPage /></RequireAuth>} />
            <Route path="/editor/:id?" element={<RequireAuth><OutfitEditorPage /></RequireAuth>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>
      <footer className="app-footer">
        <strong>코디 피팅</strong>
        <span>웹서비스설계 Term Project</span>
      </footer>
    </>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Layout />
    </AuthProvider>
  )
}
