import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import AuthForm from './AuthForm'
import { safeReturnTo, withReturnTo } from './returnTo'

export { safeReturnTo } from './returnTo'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const returnTo = params.get('returnTo')
  return (
    <AuthForm
      title="로그인"
      submitLabel="로그인"
      onSubmit={async (u, p) => {
        await login(u, p)
        navigate(safeReturnTo(returnTo), { replace: true })
      }}
      note={returnTo && returnTo !== '/' ? '이 기능은 로그인 후 쓸 수 있습니다' : undefined}
      altText="계정이 없나요?"
      altTo={withReturnTo('/signup', returnTo)}
      altLabel="회원가입"
    />
  )
}
