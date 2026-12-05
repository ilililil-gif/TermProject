import { useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import AuthForm from './AuthForm'

export default function SignupPage() {
  const { signup } = useAuth()
  const navigate = useNavigate()
  return (
    <AuthForm
      title="회원가입"
      submitLabel="가입"
      onSubmit={async (u, p) => {
        await signup(u, p)
        navigate('/mine', { replace: true })
      }}
      altText="이미 계정이 있나요?"
      altTo="/login"
      altLabel="로그인"
    />
  )
}
