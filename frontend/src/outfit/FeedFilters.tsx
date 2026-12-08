import type { Gender, Season, Style } from '../api'
import CheckDropdown from './CheckDropdown'
import { GENDERS, SEASONS, STYLES } from './tags'

/** The gender, season and style dropdowns of the public feed. */
export default function FeedFilters({
  genders,
  seasons,
  styles,
  onGenders,
  onSeasons,
  onStyles,
}: {
  genders: Gender[]
  seasons: Season[]
  styles: Style[]
  onGenders(next: Gender[]): void
  onSeasons(next: Season[]): void
  onStyles(next: Style[]): void
}) {
  return (
    <div className="feed-filters">
      <CheckDropdown<Gender> label="성별" options={GENDERS} chosen={genders} onChange={onGenders} />
      <CheckDropdown<Season> label="계절" options={SEASONS} chosen={seasons} onChange={onSeasons} />
      <CheckDropdown<Style> label="스타일" options={STYLES} chosen={styles} onChange={onStyles} />
    </div>
  )
}
