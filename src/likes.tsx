import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { apiFetch } from './api'
import { useAuth } from './auth'
import type { Item } from './types'

type LikesState = {
  items: Item[]
  has: (itemId: string) => boolean
  // いいねする / 取り消す。新しいいいねの数を返す
  toggle: (item: Item) => Promise<number>
}

type LikeResponse = { liked: boolean; like_count: number }

const LikesContext = createContext<LikesState | null>(null)

export function LikesProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth()
  // だれのいいねか(uid)も一緒に覚えて、アカウントを切り替えたときに前の人のいいねを出さない
  const [state, setState] = useState<{ uid: string; items: Item[] } | null>(null)
  const uid = user && profile ? user.uid : null

  // ログインしている(DB に登録済みの)人だけ、いいねした服を読む
  useEffect(() => {
    if (!uid) return
    let cancelled = false
    apiFetch<Item[]>('/me/likes')
      .then((data) => {
        if (!cancelled) setState({ uid, items: data })
      })
      .catch(() => {
        if (!cancelled) setState({ uid, items: [] })
      })
    return () => {
      cancelled = true
    }
  }, [uid])

  const items = uid && state?.uid === uid ? state.items : []
  const has = (itemId: string) => items.some((it) => it.id === itemId)

  const toggle = useCallback(
    async (item: Item) => {
      if (!uid) throw new Error('ログインしてください')
      const liked = state?.uid === uid && state.items.some((it) => it.id === item.id)
      const data = await apiFetch<LikeResponse>(`/items/${item.id}/${liked ? 'unlike' : 'like'}`, { method: 'POST' })
      setState((prev) => {
        const rest = (prev?.uid === uid ? prev.items : []).filter((it) => it.id !== item.id)
        return { uid, items: data.liked ? [{ ...item, like_count: data.like_count }, ...rest] : rest }
      })
      return data.like_count
    },
    [uid, state],
  )

  return <LikesContext.Provider value={{ items, has, toggle }}>{children}</LikesContext.Provider>
}

export function useLikes() {
  const ctx = useContext(LikesContext)
  if (!ctx) throw new Error('useLikes は LikesProvider の中で使ってください')
  return ctx
}
