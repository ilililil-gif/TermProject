import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import AuthForm from './AuthForm'

/** Only same-site absolute paths are accepted as a return target (no open redirect). */
export function safeReturnTo(value: string | null): string {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/mine'
}

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  return (
    <AuthForm
      title="로그인"
      submitLabel="로그인"
      onSubmit={async (u, p) => {
        await login(u, p)
        navigate(safeReturnTo(params.get('returnTo')), { replace: true })
      }}
      altText="계정이 없나요?"
      altTo="/signup"
      altLabel="회원가입"
    />
  )
}
