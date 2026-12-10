import { formatCm } from './measures'
import type { Measure } from './types'

// 実寸を「項目名」と「寸法」の小さなマスで並べる(出品者の実寸にも、AI の目安にも使う)
export default function MeasureList({ measures, approx = false }: { measures: Measure[]; approx?: boolean }) {
  return (
    <dl className="measure-list">
      {measures.map((m) => (
        <div key={m.label}>
          <dt>{m.label}</dt>
          <dd>{formatCm(m, approx)}</dd>
        </div>
      ))}
    </dl>
  )
}