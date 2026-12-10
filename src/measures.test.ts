import { describe, expect, it } from 'vitest'
import { formatCm, formatMeasure, sellerMeasures } from './measures'
import type { Item } from './types'

// テスト用の商品(実寸はすべて空。テストごとに必要なところだけ入れる)
function makeItem(fields: Partial<Item>): Item {
  return {
    id: '01TEST',
    seller_id: 'seller',
    seller_name: '花子',
    title: 'テスト',
    description: 'テストの服',
    category: 'tops',
    subcategory: 'knit',
    color: 'white',
    gender: 'unisex',
    moderation_note: '',
    price: 3000,
    size_label: 'M',
    condition: 'good',
    brand: null,
    length_cm: null,
    width_cm: null,
    shoulder_cm: null,
    sleeve_cm: null,
    inseam_cm: null,
    rise_cm: null,
    waist_min_cm: null,
    waist_max_cm: null,
    hip_cm: null,
    thigh_cm: null,
    hem_cm: null,
    image_url: 'https://example.com/a.jpg',
    status: 'on_sale',
    created_at: '2026-12-02T00:00:00Z',
    like_count: 0,
    ...fields,
  }
}

describe('sellerMeasures', () => {
  it('トップスは着丈・身幅・肩幅・袖丈の順に、入力があるものだけ並べる', () => {
    const item = makeItem({ length_cm: 68, sleeve_cm: 60, inseam_cm: 70 })
    expect(sellerMeasures(item)).toEqual([
      { label: '着丈', cm: 68 },
      { label: '袖丈', cm: 60 },
    ])
  })

  it('ボトムスはウエストの幅も持つ', () => {
    const item = makeItem({ category: 'bottoms', waist_min_cm: 74, waist_max_cm: 80, inseam_cm: 70, length_cm: 68 })
    expect(sellerMeasures(item)).toEqual([
      { label: 'ウエスト周り', cm: 74, max_cm: 80 },
      { label: '股下', cm: 70 },
    ])
  })

  it('実寸がなければ空', () => {
    expect(sellerMeasures(makeItem({}))).toEqual([])
  })
})

describe('formatMeasure', () => {
  it('ふつうの実寸', () => {
    expect(formatMeasure({ label: '着丈', cm: 68 })).toBe('着丈 68cm')
  })

  it('幅のある実寸', () => {
    expect(formatMeasure({ label: 'ウエスト周り', cm: 70, max_cm: 80 })).toBe('ウエスト周り 70〜80cm')
  })

  it('AI の目安は「約」を付ける', () => {
    expect(formatMeasure({ label: '着丈', cm: 68 }, true)).toBe('着丈 約68cm')
  })

  it('寸法だけを書く', () => {
    expect(formatCm({ label: '着丈', cm: 68 }, true)).toBe('約68cm')
    expect(formatCm({ label: 'ウエスト周り', cm: 70, max_cm: 80 })).toBe('70〜80cm')
  })
})