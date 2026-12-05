import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './AuthContext'
import RequireAuth from './RequireAuth'
import LoginPage from './pages/LoginPage'
import SignupPage from './pages/SignupPage'
import MyOutfitsPage from './pages/MyOutfitsPage'
import PublicFeedPage from './pages/PublicFeedPage'
import OutfitEditorPage from './pages/OutfitEditorPage'
import OutfitViewPage from './pages/OutfitViewPage'
import { draftStore } from './lib/draftStore'

function Layout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  return (
    <>
      <header className="app-header">
        <Link to="/mine">코디 피팅</Link>
        <nav>
          <Link to="/mine">내 코디</Link>
          <Link to="/public">공개 코디</Link>
          <Link to="/editor">새 코디</Link>
        </nav>
        {user ? (
          <span>
            <span>{user.username}</span> <button onClick={() => {
                draftStore.clearAll()
                void logout()
              }}>로그아웃</button>
          </span>
        ) : (
          <Link to="/login">로그인</Link>
        )}
        <span hidden data-testid="location">
          {location.pathname + location.search}
        </span>
      </header>
      <main>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/mine" element={<RequireAuth><MyOutfitsPage /></RequireAuth>} />
          <Route path="/public" element={<RequireAuth><PublicFeedPage /></RequireAuth>} />
          <Route path="/editor/:id?" element={<RequireAuth><OutfitEditorPage /></RequireAuth>} />
          <Route path="/outfits/:id" element={<RequireAuth><OutfitViewPage /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/mine" replace />} />
        </Routes>
      </main>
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
