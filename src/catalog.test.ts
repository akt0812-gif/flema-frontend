import { describe, expect, it } from 'vitest'
import { COLORS, GROUPS, findSub, kindLabel } from './catalog'

describe('catalog', () => {
  it('小分類と色の値が重なっていない', () => {
    const subs = GROUPS.flatMap((g) => g.subs.map((s) => s.id))
    expect(new Set(subs).size).toBe(subs.length)
    expect(new Set(COLORS.map((c) => c.id)).size).toBe(COLORS.length)
  })

  it('アウターは上に着る服、スカートは下にはく服', () => {
    expect(findSub('coat')?.group.category).toBe('tops')
    expect(findSub('skirt')?.group.category).toBe('bottoms')
    expect(findSub('sneakers')).toBeNull()
  })

  it('分類の名前', () => {
    expect(kindLabel({ subcategory: 'denim', category: 'bottoms' })).toBe('パンツ > デニムパンツ')
    expect(kindLabel({ subcategory: '', category: 'bottoms' })).toBe('ボトムス') // 古い商品
  })
})