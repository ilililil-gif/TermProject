import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, messageOf, type Outfit, type Role } from '../api'
import AccountSettings from './AccountSettings'
import { useAuth } from './auth'
import { GROUPS, groupOf } from '../outfit/outfit'
import BodySection from './BodySection'
import NicknameRow from './NicknameRow'

const ROLE_LABEL: Record<Role, string> = { USER: '일반 회원', ADMIN: '관리자' }

/** The account as the server knows it, with a short count of what the user has made and liked. */
export default function MyInfoPage() {
  const { user } = useAuth()
  const [mine, setMine] = useState<Outfit[] | null>(null)
  const [liked, setLiked] = useState<Outfit[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([api<Outfit[]>('/api/outfits/mine'), api<Outfit[]>('/api/outfits/liked')])
      .then(([m, l]) => {
        if (cancelled) return
        setMine(m)
        setLiked(l)
      })
      .catch((e) => !cancelled && setError(messageOf(e)))
    return () => {
      cancelled = true
    }
  }, [])

  if (!user) return null
  const received = mine?.reduce((sum, o) => sum + o.likeCount, 0) ?? 0

  return (
    <section data-testid="page-me" className="my-info">
      <div className="page-head">
        <h2>내 정보</h2>
      </div>
      {error && <p role="alert">{error}</p>}
      <dl>
        <div>
          <dt>아이디</dt>
          <dd>{user.username}</dd>
        </div>
        <NicknameRow nickname={user.nickname} />
        <div>
          <dt>회원 구분</dt>
          <dd>{ROLE_LABEL[user.role]}</dd>
        </div>
        <div>
          <dt>내 코디</dt>
          <dd>
            {mine ? (
              <>
                {mine.length}개{' '}
                <span className="detail">
                  {GROUPS.map((g) => `${g.label} ${mine.filter((o) => groupOf(o).key === g.key).length}`).join(' · ')}
                </span>
              </>
            ) : (
              '-'
            )}
          </dd>
        </div>
        <div>
          <dt>받은 좋아요</dt>
          <dd>{mine ? `${received}개` : '-'}</dd>
        </div>
        <div>
          <dt>좋아요한 코디</dt>
          <dd>{liked ? `${liked.length}개` : '-'}</dd>
        </div>
      </dl>
      <div className="links">
        <Link to="/mine" className="btn">
          내 코디 보기
        </Link>
        <Link to="/likes" className="btn">
          좋아요 보기
        </Link>
      </div>
      <BodySection />
      <AccountSettings />
    </section>
  )
}
