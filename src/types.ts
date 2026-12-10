export type AppUser = {
  id: string
  name: string
  email: string
  bio: string // 自己紹介(出品者のページに出る)
  role: string // user / admin(管理者)
  height_cm: number | null // 身長(マイページのサイズの設定)
  usual_size: string // いつものサイズ(未設定なら "")
  fit_preference: string // いつもの着方 tight / regular / loose(未設定なら "")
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
  category: Category // tops / bottoms(試着・サイズで使う。小分類から決まる)
  subcategory: string // 小分類(knit・slacks など。catalog.ts)
  color: string // 色(black など。古い商品は "")
  gender: string // mens / womens / unisex
  price: number
  size_label: string
  condition: string // 商品の状態(new・good など。catalog.ts の CONDITIONS。古い商品は "")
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
    status: 'on_sale' | 'sold' | 'hidden' | 'pending' | 'rejected' // hidden = 取り下げ中、pending = 確認待ち、rejected = 却下(出品者と管理者にだけ見える)
  moderation_note: string // 確認待ち・却下の理由(AI か管理者が書く)
  created_at: string
  like_count: number
    offer_price?: number // カートでだけ付く: 値下げが受け入れられたときの、この人だけの値段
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

// AI スタイリストが組んだ全身コーデ(2〜3着)
export type StylistOutfit = {
  title: string
  reason: string
  items: Item[]
  total: number // 合計金額
}


export type OfferStatus = 'pending' | 'accepted' | 'declined' | 'canceled'

// 値下げのお願い
export type Offer = {
  id: string
  item_id: string
  item_title: string
  item_image_url: string
  item_price: number // 今の値段
  seller_id: string
  buyer_id: string
  buyer_name: string
  price: number // お願いした値段
  message: string
  status: OfferStatus
  reply: string | null // 出品者の返事
  created_at: string
}

// AI の相場の目安
export type MarketAdvice = {
  market_low: number
  market_high: number
  market_reason: string
}

export type BuyerAssist = MarketAdvice & { draft: string }
export type SellerAssist = MarketAdvice & { recommendation: 'accept' | 'decline'; reply: string }

// お知らせ(値下げなど)
export type Notification = {
  id: string
  kind: string // price_drop など
  item_id: string
  item_title: string
  item_image_url: string
  body: string
  unread: boolean
  created_at: string
}

// AI 出品アシストの下書き
export type ListingDraft = MarketAdvice & {
  title: string
  description: string
  category: Category
    subcategory: string
  color: string
    gender: string
  brand: string // 分からなければ ""
}

// AI に探してもらった結果
export type SearchPick = { item: Item; reason: string }
export type AiSearchResult = { message: string; picks: SearchPick[] }

// 写真で探した結果(トップに出すため、ページの移動に持たせて渡す)
export type PhotoSearchMode = 'similar' | 'match'
export type PhotoSearch = { mode: PhotoSearchMode; thumb: string; result: AiSearchResult }

// 取引の評価
export type Review = {
  rating: 'good' | 'bad'
  comment: string
  role: 'buyer' | 'seller' // 評価した人が購入者か出品者か
  reviewer_name: string
  item_title?: string
  created_at: string
}

// 取引の様子(購入者と出品者だけが見られる)
export type Trade = {
  status: 'purchased' | 'shipped' | 'received' | 'completed'
  role: 'buyer' | 'seller' // 見ている人
  buyer_id: string
  buyer_name: string
  seller_name: string
  purchased_at: string
  shipped_at: string | null
  received_at: string | null
  my_review: Review | null
  their_review: Review | null
}

// 出品者のページ
export type PublicProfile = {
  id: string
  name: string
  bio: string
  created_at: string
  good_count: number
  bad_count: number
  reviews: Review[]
  items: Item[]
}

// 通報(管理者ページで見る)
export type Report = {
  reason: string
  reason_label: string
  comment: string
  reporter_name: string
  created_at: string
}
export type ReportedItem = { item: Item; reports: Report[] }