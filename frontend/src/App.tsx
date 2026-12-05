import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './AuthContext'
import RequireAuth from './RequireAuth'
import LoginPage from './pages/LoginPage'
import SignupPage from './pages/SignupPage'

// Task 10 replaces these placeholders with the real pages.
const Placeholder = ({ id }: { id: string }) => <div data-testid={`page-${id}`}>{id}</div>

function Layout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  return (
    <>
      <header className="app-header">
        <Link to="/mine">코디 피팅</Link>
        <nav>
          <Link to="/public">공개 코디</Link>
          <Link to="/editor">새 코디</Link>
        </nav>
        {user ? (
          <span>
            <span>{user.username}</span> <button onClick={() => void logout()}>로그아웃</button>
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
          <Route path="/mine" element={<RequireAuth><Placeholder id="mine" /></RequireAuth>} />
          <Route path="/public" element={<RequireAuth><Placeholder id="public" /></RequireAuth>} />
          <Route path="/editor/:id?" element={<RequireAuth><Placeholder id="editor" /></RequireAuth>} />
          <Route path="/outfits/:id" element={<RequireAuth><Placeholder id="outfit" /></RequireAuth>} />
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
