export type AppUser = {
  id: string
  name: string
  email: string
  created_at: string
}

export type Category = 'tops' | 'bottoms'

export const CATEGORY_LABELS: Record<Category, string> = {
  tops: 'トップス',
  bottoms: 'ボトムス',
}

export type Item = {
  id: string
  seller_id: string
  seller_name: string
  title: string
  description: string
  category: Category
  price: number
  size_label: string
  brand: string | null
  // トップスの実寸
  length_cm: number | null
  width_cm: number | null
  shoulder_cm: number | null
  sleeve_cm: number | null
  // ボトムスの実寸(ウエスト・ヒップ・もも・裾は一周の長さ)
  inseam_cm: number | null
  rise_cm: number | null
  waist_min_cm: number | null
  waist_max_cm: number | null
  hip_cm: number | null
  thigh_cm: number | null
  hem_cm: number | null
  image_url: string
  status: 'on_sale' | 'sold'
  created_at: string
  like_count: number
}

export type Message = {
  id: string
  sender_id: string
  sender_name: string
  body: string
  created_at: string
}

export type Thread = {
  item_id: string
  item_title: string
  item_image_url: string
  asker_id: string
  asker_name: string
  seller_id: string
  seller_name: string
  last_body: string
  last_at: string
    unread: boolean // 相手からの新しいメッセージを、まだ読んでいない
}

export type Measure = {
  label: string
  cm: number
  max_cm?: number
}

export type SizeEstimate = {
  measures: Measure[]
  note: string
  created_at: string
}

export type FitAdvice = {
  verdict: 'small' | 'just' | 'large'
  advice: string
}

export const SIZE_LABELS = ['S', 'M', 'L', 'XL', 'フリー'] as const

export type OutfitSuggestion = {
  title: string
  reason: string
  items: Item[] // 一緒に着る服(1〜2着)
}

export type OutfitStyle = 'auto' | 'clean' | 'casual'