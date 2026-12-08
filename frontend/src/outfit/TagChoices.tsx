import type { Gender, Season, Style } from '../api'
import CheckDropdown from './CheckDropdown'
import { GENDERS, SEASONS, STYLES } from './tags'

/** Choosing an outfit's gender, seasons and styles, with the same dropdowns the public feed filters with. */
export default function TagChoices({
  genders,
  seasons,
  styles,
  disabled = false,
  onGenders,
  onSeasons,
  onStyles,
}: {
  genders: Gender[]
  seasons: Season[]
  styles: Style[]
  disabled?: boolean
  onGenders(next: Gender[]): void
  onSeasons(next: Season[]): void
  onStyles(next: Style[]): void
}) {
  const none = '선택 안 함'
  return (
    <div className="feed-filters">
      <CheckDropdown<Gender> label="성별" options={GENDERS} chosen={genders} noneLabel={none} disabled={disabled} onChange={onGenders} />
      <CheckDropdown<Season> label="계절" options={SEASONS} chosen={seasons} noneLabel={none} disabled={disabled} onChange={onSeasons} />
      <CheckDropdown<Style> label="스타일" options={STYLES} chosen={styles} noneLabel={none} disabled={disabled} onChange={onStyles} />
    </div>
  )
}
