import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import AuthForm from './AuthForm'
import { safeReturnTo, withReturnTo } from '../lib/returnTo'

export default function SignupPage() {
  const { signup } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const returnTo = params.get('returnTo')
  return (
    <AuthForm
      title="회원가입"
      submitLabel="가입"
      onSubmit={async (u, p) => {
        await signup(u, p)
        navigate(safeReturnTo(returnTo), { replace: true })
      }}
      altText="이미 계정이 있나요?"
      altTo={withReturnTo('/login', returnTo)}
      altLabel="로그인"
    />
  )
}
