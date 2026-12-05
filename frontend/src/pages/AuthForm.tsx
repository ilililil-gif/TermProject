import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../api/client'

interface Props {
  title: string
  submitLabel: string
  onSubmit(username: string, password: string): Promise<void>
  altText: string
  altTo: string
  altLabel: string
}

export default function AuthForm({ title, submitLabel, onSubmit, altText, altTo, altLabel }: Props) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handle(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await onSubmit(username, password)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '알 수 없는 오류가 발생했습니다')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handle} className="auth-form">
      <h2>{title}</h2>
      <label>
        아이디
        <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
      </label>
      <label>
        비밀번호
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={submitLabel === '가입' ? 'new-password' : 'current-password'}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={busy}>
        {submitLabel}
      </button>
      <p>
        {altText} <Link to={altTo}>{altLabel}</Link>
      </p>
    </form>
  )
}
