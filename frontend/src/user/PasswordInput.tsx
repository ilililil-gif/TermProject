import { useId, useState } from 'react'

/** An open eye, or a struck-through one while the password is showing (pressing it hides the password again). */
function Eye({ off }: { off: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M4 4l16 16" />}
    </svg>
  )
}

/** A password field with an eye button inside it that shows what was typed. */
export default function PasswordInput({
  label,
  value,
  onChange,
  autoComplete,
}: {
  label: string
  value: string
  onChange(value: string): void
  autoComplete: 'current-password' | 'new-password'
}) {
  const id = useId()
  const [shown, setShown] = useState(false)
  return (
    <div className="password-field">
      <label htmlFor={id}>{label}</label>
      <div>
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          autoCapitalize="off"
          spellCheck={false}
        />
        {/* type="button": a plain button inside a form would submit it */}
        <button type="button" aria-label={`${label} 보기`} aria-pressed={shown} onClick={() => setShown((v) => !v)}>
          <Eye off={shown} />
        </button>
      </div>
    </div>
  )
}
