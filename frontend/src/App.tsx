import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth, RequireAuth, loginUrl, LoginPage, SignupPage } from './user/auth'
import { draftStore } from './outfit/outfit'
import MyOutfitsPage from './outfit/MyOutfitsPage'
import LandingPage from './LandingPage'
import PublicFeedPage from './outfit/PublicFeedPage'
import OutfitEditorPage from './outfit/OutfitEditorPage'
import OutfitViewPage from './outfit/OutfitViewPage'
import LikedOutfitsPage from './outfit/LikedOutfitsPage'
import PicturesPage from './ai/PicturesPage'
import MyInfoPage from './user/MyInfoPage'
import AdminPage from './outfit/AdminPage'
import UserMenu from './user/UserMenu'

const isAuthPage = (pathname: string) => pathname === '/login' || pathname === '/signup'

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
          홈
        </Link>
        <nav className="category-strip" aria-label="둘러보기">
          <Link to="/outfits" aria-current={location.pathname === '/outfits' ? 'page' : undefined}>
            공개 코디
          </Link>
          {user?.role === 'ADMIN' && (
            <Link to="/admin" aria-current={location.pathname === '/admin' ? 'page' : undefined}>
              관리자
            </Link>
          )}
        </nav>
        <div className="header-actions">
          {user ? (
            <>
              <UserMenu name={user.nickname} />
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
            <Route path="/me" element={<RequireAuth><MyInfoPage /></RequireAuth>} />
            <Route path="/likes" element={<RequireAuth><LikedOutfitsPage /></RequireAuth>} />
            <Route path="/admin" element={<RequireAuth><AdminPage /></RequireAuth>} />
            <Route path="/pictures" element={<RequireAuth><PicturesPage /></RequireAuth>} />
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
