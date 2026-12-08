import { useState } from 'react'
import { api, messageOf, type Gender, type Outfit, type Season, type Style } from '../api'
import TagChoices from './TagChoices'
import { Tags } from './tags'

/** The owner's view of an outfit's seasons and styles: shown as labels, and changeable even after it was saved. */
export default function TagEditor({ outfit, onSaved }: { outfit: Outfit; onSaved(updated: Outfit): void }) {
  const [editing, setEditing] = useState(false)
  const [genders, setGenders] = useState<Gender[]>([])
  const [seasons, setSeasons] = useState<Season[]>([])
  const [styles, setStyles] = useState<Style[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    setBusy(true)
    setError(null)
    try {
      onSaved(await api<Outfit>(`/api/outfits/${outfit.id}/tags`, { method: 'PUT', json: { seasons, styles, genders } }))
      setEditing(false)
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setBusy(false)
    }
  }

  if (!editing) {
    return (
      <div className="tag-editor">
        <Tags genders={outfit.genders} seasons={outfit.seasons} styles={outfit.styles} />
        <button
          type="button"
          onClick={() => {
            setSeasons(outfit.seasons ?? [])
            setStyles(outfit.styles ?? [])
            setGenders(outfit.genders ?? [])
            setError(null)
            setEditing(true)
          }}
        >
          성별·계절·스타일 변경
        </button>
      </div>
    )
  }
  return (
    <div className="tag-editor">
      <TagChoices
        genders={genders}
        seasons={seasons}
        styles={styles}
        disabled={busy}
        onGenders={setGenders}
        onSeasons={setSeasons}
        onStyles={setStyles}
      />
      {error && <p role="alert">{error}</p>}
      <button type="button" className="primary" disabled={busy} onClick={() => void save()}>
        태그 저장
      </button>{' '}
      <button type="button" disabled={busy} onClick={() => setEditing(false)}>
        취소
      </button>
    </div>
  )
}
