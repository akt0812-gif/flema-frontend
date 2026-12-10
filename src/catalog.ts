// 服の分類(ZOZOTOWN を参考にした「大分類 > 小分類」)と色。Go の catalog.go と同じ中身
import { CATEGORY_LABELS, type Category, type Item } from './types'

export type Group = { id: string; label: string; category: Category; subs: { id: string; label: string }[] }

export const GROUPS: Group[] = [
  {
    id: 'tops',
    label: 'トップス',
    category: 'tops',
    subs: [
      { id: 'tshirt', label: 'Tシャツ・カットソー' },
      { id: 'shirt', label: 'シャツ・ブラウス' },
      { id: 'polo', label: 'ポロシャツ' },
      { id: 'knit', label: 'ニット・セーター' },
      { id: 'cardigan', label: 'カーディガン' },
      { id: 'hoodie', label: 'パーカー' },
      { id: 'sweat', label: 'スウェット' },
      { id: 'vest', label: 'ベスト' },
      { id: 'tops_other', label: 'その他トップス' },
    ],
  },
  {
    id: 'outer',
    label: 'アウター',
    category: 'tops',
    subs: [
      { id: 'tailored', label: 'テーラードジャケット' },
      { id: 'blouson', label: 'ブルゾン' },
      { id: 'denim_jacket', label: 'デニムジャケット' },
      { id: 'coat', label: 'コート' },
      { id: 'down', label: 'ダウンジャケット' },
    ],
  },
    {
    id: 'onepiece',
    label: 'ワンピース',
    category: 'tops', // 試着・サイズでは「上に着る服」として扱う(着丈・身幅などで測れるため)
    subs: [
      { id: 'onepiece_shirt', label: 'シャツワンピース' },
      { id: 'onepiece_knit', label: 'ニットワンピース' },
      { id: 'onepiece_dress', label: 'ワンピース・ドレス' },
      { id: 'allinone', label: 'サロペット・オールインワン' },
    ],
  },

  {
    id: 'pants',
    label: 'パンツ',
    category: 'bottoms',
    subs: [
      { id: 'slacks', label: 'スラックス' },
      { id: 'denim', label: 'デニムパンツ' },
      { id: 'chino', label: 'チノパンツ' },
      { id: 'cargo', label: 'カーゴパンツ' },
      { id: 'sweatpants', label: 'スウェットパンツ' },
      { id: 'shorts', label: 'ショートパンツ' },
      { id: 'pants_other', label: 'その他パンツ' },
    ],
  },
  {
    id: 'skirt',
    label: 'スカート',
    category: 'bottoms',
    subs: [{ id: 'skirt', label: 'スカート' }],
  },
]

// hex は見本の丸の色(multi は虹色の丸にする)
export const COLORS = [
  { id: 'white', label: 'ホワイト', hex: '#ffffff' },
  { id: 'black', label: 'ブラック', hex: '#1d1d1f' },
  { id: 'gray', label: 'グレー', hex: '#9a9aa0' },
  { id: 'beige', label: 'ベージュ', hex: '#e3d3b4' },
  { id: 'brown', label: 'ブラウン', hex: '#7a5232' },
  { id: 'khaki', label: 'カーキ', hex: '#8a8456' },
  { id: 'green', label: 'グリーン', hex: '#3f8f4f' },
  { id: 'navy', label: 'ネイビー', hex: '#24345e' },
  { id: 'blue', label: 'ブルー', hex: '#3d7bd9' },
  { id: 'purple', label: 'パープル', hex: '#8a5cc2' },
  { id: 'yellow', label: 'イエロー', hex: '#f2cf3d' },
  { id: 'pink', label: 'ピンク', hex: '#f0a3bd' },
  { id: 'red', label: 'レッド', hex: '#d93a3a' },
  { id: 'orange', label: 'オレンジ', hex: '#ee8a33' },
  { id: 'multi', label: 'マルチ・柄', hex: 'multi' },
] as const
// メンズ・レディース(男女兼用は、どちらを選んでも出る)
export const GENDERS = [
  { id: 'mens', label: 'メンズ' },
  { id: 'womens', label: 'レディース' },
  { id: 'unisex', label: '男女兼用' },
] as const
// 商品の状態(メルカリと同じ6段階。上ほど状態が良い)。Go の catalog.go と同じ中身
export const CONDITIONS = [
  { id: 'new', label: '新品・未使用' },
  { id: 'like_new', label: '未使用に近い' },
  { id: 'good', label: '目立った傷や汚れなし' },
  { id: 'fair', label: 'やや傷や汚れあり' },
  { id: 'poor', label: '傷や汚れあり' },
  { id: 'bad', label: '全体的に状態が悪い' },
] as const

export function findCondition(conditionId: string) {
  return CONDITIONS.find((c) => c.id === conditionId) ?? null
}
export function findGender(genderId: string) {
  return GENDERS.find((g) => g.id === genderId) ?? null
}
// 小分類 → 大分類
export function findSub(subId: string) {
  for (const g of GROUPS) {
    const s = g.subs.find((x) => x.id === subId)
    if (s) return { group: g, sub: s }
  }
  return null
}

// 服が入る大分類(古い服で小分類がなければ、トップス/パンツに入れる)
export function groupOf(item: Pick<Item, 'subcategory' | 'category'>) {
  return findSub(item.subcategory)?.group.id ?? (item.category === 'bottoms' ? 'pants' : 'tops')
}

export function findGroup(groupId: string) {
  return GROUPS.find((g) => g.id === groupId) ?? null
}

export function findColor(colorId: string) {
  return COLORS.find((c) => c.id === colorId) ?? null
}

// 「アウター > コート」のような名前(小分類がない古い商品は「トップス」「ボトムス」)
export function kindLabel(item: Pick<Item, 'subcategory' | 'category'>) {
  const found = findSub(item.subcategory)
  return found ? `${found.group.label} > ${found.sub.label}` : CATEGORY_LABELS[item.category]
}