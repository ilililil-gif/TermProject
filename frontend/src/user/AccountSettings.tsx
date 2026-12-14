import { startTransition, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, messageOf, TOKEN_KEY, type LoginResponse } from '../api'
import { draftStore } from '../outfit/outfit'
import { useAuth } from './auth'
import PasswordInput from './PasswordInput'

/** The buttons only guide the user; the server checks the password and the length rules. */
function ChangePassword() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setDone(false)
    if (next !== again) {
      setError('새 비밀번호가 서로 다릅니다')
      return
    }
    setBusy(true)
    try {
      const res = await api<LoginResponse>('/api/auth/password', { method: 'PUT', json: { currentPassword: current, newPassword: next } })
      // The old token stopped working with the old password; keep this browser logged in with the new one.
      localStorage.setItem(TOKEN_KEY, res.token)
      setCurrent('')
      setNext('')
      setAgain('')
      setDone(true)
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} aria-label="비밀번호 변경">
      <h3>비밀번호 변경</h3>
      <PasswordInput label="현재 비밀번호" value={current} onChange={setCurrent} autoComplete="current-password" />
      <PasswordInput label="새 비밀번호" value={next} onChange={setNext} autoComplete="new-password" />
      <PasswordInput label="새 비밀번호 확인" value={again} onChange={setAgain} autoComplete="new-password" />
      {error && <p role="alert">{error}</p>}
      {done && <p role="status">비밀번호를 바꿨습니다</p>}
      <button type="submit" disabled={busy}>
        비밀번호 바꾸기
      </button>
    </form>
  )
}

function DeleteAccount() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Asked on the page itself: some embedded browsers suppress window.confirm() and answer "cancel" for the user.
  const [asking, setAsking] = useState(false)

  /** The first press (or Enter) only asks; nothing is sent until the second button. */
  function ask(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setAsking(true)
  }

  async function remove() {
    setBusy(true)
    try {
      await api('/api/auth/me', { method: 'DELETE', json: { password } })
    } catch (err) {
      setError(messageOf(err))
      setBusy(false)
      setAsking(false)
      return
    }
    draftStore.clearAll()
    // One transition for both: logging out while the members-only page is still shown would send us to the login page.
    startTransition(() => {
      void navigate('/')
      void logout()
    })
  }

  return (
    <form onSubmit={ask} aria-label="회원 탈퇴" className="danger-zone">
      <h3>회원 탈퇴</h3>
      <p>계정과 내가 만든 코디(공개 중인 것 포함), 좋아요가 모두 삭제되며 되돌릴 수 없습니다.</p>
      <PasswordInput label="탈퇴 확인 비밀번호" value={password} onChange={setPassword} autoComplete="current-password" />
      {error && <p role="alert">{error}</p>}
      {asking ? (
        <div role="group" aria-label="탈퇴 확인" className="confirm">
          <p>정말 탈퇴할까요?</p>
          <button type="button" className="danger" disabled={busy} onClick={() => void remove()}>
            탈퇴하기
          </button>
          <button type="button" disabled={busy} onClick={() => setAsking(false)}>
            취소
          </button>
        </div>
      ) : (
        <button type="submit">회원 탈퇴</button>
      )}
    </form>
  )
}

export default function AccountSettings() {
  return (
    <div className="account-settings">
      <ChangePassword />
      <DeleteAccount />
    </div>
  )
}
