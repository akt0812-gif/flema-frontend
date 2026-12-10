import { describe, expect, it } from 'vitest'
import { COLORS, CONDITIONS, GROUPS, findCondition, findSub, groupOf, kindLabel } from './catalog'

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
    it('ワンピースは上に着る服として扱う', () => {
    expect(findSub('onepiece_shirt')?.group.category).toBe('tops')
    expect(kindLabel({ subcategory: 'allinone', category: 'tops' })).toBe('ワンピース > サロペット・オールインワン')
  })

  it('商品の状態', () => {
    expect(new Set(CONDITIONS.map((c) => c.id)).size).toBe(CONDITIONS.length)
    expect(findCondition('good')?.label).toBe('目立った傷や汚れなし')
    expect(findCondition('')).toBeNull() // 古い商品
  })

  it('服が入る大分類', () => {
    expect(groupOf({ subcategory: 'coat', category: 'tops' })).toBe('outer')
    expect(groupOf({ subcategory: '', category: 'tops' })).toBe('tops') // 古い商品
    expect(groupOf({ subcategory: '', category: 'bottoms' })).toBe('pants')
  })

  it('分類の名前', () => {
    expect(kindLabel({ subcategory: 'denim', category: 'bottoms' })).toBe('パンツ > デニムパンツ')
    expect(kindLabel({ subcategory: '', category: 'bottoms' })).toBe('ボトムス') // 古い商品
  })
})