import type { Gender, Season, Style } from '../api'

export const GENDERS: { value: Gender; label: string }[] = [
  { value: 'MALE', label: '남성' },
  { value: 'FEMALE', label: '여성' },
]

export const SEASONS: { value: Season; label: string }[] = [
  { value: 'SPRING', label: '봄' },
  { value: 'SUMMER', label: '여름' },
  { value: 'FALL', label: '가을' },
  { value: 'WINTER', label: '겨울' },
]

export const STYLES: { value: Style; label: string }[] = [
  { value: 'CASUAL', label: '캐주얼' },
  { value: 'STREET', label: '스트릿' },
  { value: 'MINIMAL', label: '미니멀' },
  { value: 'FORMAL', label: '포멀' },
  { value: 'SPORTY', label: '스포티' },
  { value: 'VINTAGE', label: '빈티지' },
  { value: 'LOVELY', label: '러블리' },
  { value: 'DANDY', label: '댄디' },
]

/** The genders, seasons and styles of one outfit, as small labels. Nothing when none were chosen. */
export function Tags({ genders = [], seasons = [], styles = [] }: { genders?: Gender[]; seasons?: Season[]; styles?: Style[] }) {
  const labels = [
    ...GENDERS.filter((g) => genders.includes(g.value)),
    ...SEASONS.filter((s) => seasons.includes(s.value)),
    ...STYLES.filter((s) => styles.includes(s.value)),
  ].map((t) => t.label)
  if (labels.length === 0) return null
  return (
    <ul className="outfit-tags" aria-label="성별·계절·스타일">
      {labels.map((l) => (
        <li key={l}>{l}</li>
      ))}
    </ul>
  )
}
