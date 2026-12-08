import { useState, type FormEvent } from 'react'
import { messageOf } from '../api'
import { useAuth } from './auth'

/** The nickname line of "내 정보": shows it, and turns into a small form to change it. */
export default function NicknameRow({ nickname }: { nickname: string }) {
  const { rename } = useAuth()
  const [editing, setEditing] = useState(false)
  const [typed, setTyped] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await rename(typed)
      setEditing(false)
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <dt>닉네임</dt>
      <dd>
        {editing ? (
          <form className="nickname-form" onSubmit={save}>
            <input aria-label="새 닉네임" className="nickname-input" placeholder="닉네임은 2~10글자까지 됩니다" value={typed} maxLength={10} autoFocus onChange={(e) => setTyped(e.target.value)} />
            <button type="submit" disabled={busy}>
              저장
            </button>
            <button type="button" onClick={() => setEditing(false)}>
              취소
            </button>
            <span className="detail">한글, 영문, 숫자</span>
            {error && <p role="alert">{error}</p>}
          </form>
        ) : (
          <>
            {nickname}{' '}
            <button
              type="button"
              className="nickname-change"
              onClick={() => {
                setTyped(nickname)
                setError(null)
                setEditing(true)
              }}
            >
              변경
            </button>
          </>
        )}
      </dd>
    </div>
  )
}
