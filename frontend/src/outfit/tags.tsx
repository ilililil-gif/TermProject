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

/** One small label per choice (성별, 계절, 스타일) with what was chosen, or "분류 없음" when nothing was. */
export function Tags({ genders = [], seasons = [], styles = [] }: { genders?: Gender[]; seasons?: Season[]; styles?: Style[] }) {
  const groups = [
    { name: '성별', labels: GENDERS.filter((g) => genders.includes(g.value)).map((t) => t.label) },
    { name: '계절', labels: SEASONS.filter((x) => seasons.includes(x.value)).map((t) => t.label) },
    { name: '스타일', labels: STYLES.filter((x) => styles.includes(x.value)).map((t) => t.label) },
  ]
  return (
    <ul className="outfit-tags" aria-label="성별·계절·스타일">
      {groups.map((g) => (
        <li key={g.name}>
          <span className="tag-name">{g.name}</span>
          {g.labels.length === 0 ? (
            <span className="empty-tag">분류 없음</span>
          ) : (
            g.labels.map((l) => <span key={l}>{l}</span>)
          )}
        </li>
      ))}
    </ul>
  )
}
