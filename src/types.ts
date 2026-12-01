export type AppUser = {
  id: string
  name: string
  email: string
  created_at: string
}

export type Item = {
  id: string
  seller_id: string
  seller_name: string
  title: string
  description: string
  price: number
  size_label: string
  brand: string | null
  length_cm: number | null
  width_cm: number | null
  shoulder_cm: number | null
  sleeve_cm: number | null
  image_url: string
  status: 'on_sale' | 'sold'
  created_at: string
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
}

export const SIZE_LABELS = ['S', 'M', 'L', 'XL', 'フリー'] as const