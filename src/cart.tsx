import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { apiFetch } from './api'
import { useAuth } from './auth'
import type { Item } from './types'

type CartState = {
  items: Item[]
  has: (itemId: string) => boolean
  add: (itemIds: string[]) => Promise<void>
  remove: (itemId: string) => Promise<void>
  checkout: () => Promise<Item[]>
}

const CartContext = createContext<CartState | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth()
  const [items, setItems] = useState<Item[]>([])

  // ログインしている(DB に登録済みの)人だけ、カートを読む
  useEffect(() => {
    let cancelled = false
    if (!user || !profile) {
      setItems([])
      return
    }
    apiFetch<Item[]>('/me/cart')
      .then((data) => {
        if (!cancelled) setItems(data)
      })
      .catch(() => {
        if (!cancelled) setItems([])
      })
    return () => {
      cancelled = true
    }
  }, [user, profile])

  const add = useCallback(async (itemIds: string[]) => {
    setItems(await apiFetch<Item[]>('/me/cart', { method: 'POST', body: JSON.stringify({ item_ids: itemIds }) }))
  }, [])

  const remove = useCallback(async (itemId: string) => {
    setItems(await apiFetch<Item[]>('/me/cart/remove', { method: 'POST', body: JSON.stringify({ item_id: itemId }) }))
  }, [])

  const checkout = useCallback(async () => {
    const data = await apiFetch<{ purchased: Item[] }>('/me/cart/checkout', { method: 'POST' })
    setItems([])
    return data.purchased
  }, [])

  const has = (itemId: string) => items.some((it) => it.id === itemId)

  return <CartContext.Provider value={{ items, has, add, remove, checkout }}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart は CartProvider の中で使ってください')
  return ctx
}