import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

const LINKS = [
  { to: '/editor', label: '코디 만들기' },
  { to: '/me', label: '내 정보' },
  { to: '/mine', label: '내 코디' },
  { to: '/likes', label: '좋아요 보기' },
  { to: '/pictures', label: '착용 사진' },
]

/** The logged-in user's nickname in the header. Pressing it opens the links to their own pages right below. */
export default function UserMenu({ name }: { name: string }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="user-menu" ref={root}>
      <button className="name" aria-expanded={open} aria-controls="user-menu-links" onClick={() => setOpen((v) => !v)}>
        {name}
      </button>
      {open && (
        <ul id="user-menu-links" aria-label="내 메뉴">
          {LINKS.map((l) => (
            <li key={l.to}>
              <Link to={l.to} onClick={() => setOpen(false)}>
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
