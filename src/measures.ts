import type { Item, Measure } from './types'

// 出品者が入力した実寸を、種類に合わせて並べる
export function sellerMeasures(item: Item): Measure[] {
  const list: Measure[] = []
  const add = (label: string, cm: number | null, maxCm: number | null = null) => {
    if (cm === null) return
    list.push(maxCm !== null ? { label, cm, max_cm: maxCm } : { label, cm })
  }
  if (item.category === 'bottoms') {
    add('ウエスト周り', item.waist_min_cm, item.waist_max_cm)
    add('ヒップ周り', item.hip_cm)
    add('股上', item.rise_cm)
    add('股下', item.inseam_cm)
    add('もも周り', item.thigh_cm)
    add('裾周り', item.hem_cm)
  } else {
    add('着丈', item.length_cm)
    add('身幅', item.width_cm)
    add('肩幅', item.shoulder_cm)
    add('袖丈', item.sleeve_cm)
  }
  return list
}

// 寸法だけを「70〜80cm」「約68cm」のように書く
export function formatCm(m: Measure, approx = false): string {
  const p = approx ? '約' : ''
  return m.max_cm ? `${p}${m.cm}〜${m.max_cm}cm` : `${p}${m.cm}cm`
}

// 「ウエスト周り 70〜80cm」「着丈 約68cm」のように書く
export function formatMeasure(m: Measure, approx = false): string {
  return `${m.label} ${formatCm(m, approx)}`
}