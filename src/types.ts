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

export const SIZE_LABELS = ['S', 'M', 'L', 'XL', 'フリー'] as const