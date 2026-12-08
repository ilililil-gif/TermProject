import { useEffect, useRef, useState } from 'react'

/** A button that opens a list of checkboxes. Any number can be on; none on is shown as `noneLabel`. */
export default function CheckDropdown<T extends string>({
  label,
  options,
  chosen,
  noneLabel = '전체',
  disabled = false,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  chosen: T[]
  noneLabel?: string
  disabled?: boolean
  onChange(next: T[]): void
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  // The list closes on a click elsewhere or Escape.
  useEffect(() => {
    if (!open) return
    const outside = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('mousedown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  const names = options.filter((o) => chosen.includes(o.value)).map((o) => o.label)

  return (
    <div className="filter-dropdown" ref={root}>
      <button type="button" aria-expanded={open} disabled={disabled} onClick={() => setOpen((o) => !o)}>
        {label}: {names.length === 0 ? noneLabel : names.join(', ')} ▾
      </button>
      {open && (
        <div className="filter-options" role="group" aria-label={label}>
          <label>
            <input type="checkbox" checked={chosen.length === 0} onChange={() => onChange([])} />
            {noneLabel}
          </label>
          {options.map((o) => (
            <label key={o.value}>
              <input
                type="checkbox"
                checked={chosen.includes(o.value)}
                onChange={() => onChange(chosen.includes(o.value) ? chosen.filter((v) => v !== o.value) : [...chosen, o.value])}
              />
              {o.label}
            </label>
          ))}
        </div>
      )}
    </div>
  )
}
