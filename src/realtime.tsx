import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { apiFetch } from './api'
import { useAuth } from './auth'
import { auth } from './firebase'
import type { Message, Offer } from './types'

// Go から WebSocket で届くもの
export type RealtimeEvent =
  | { type: 'message'; item_id: string; asker_id: string; message: Message }
  | { type: 'typing'; item_id: string; asker_id: string; user_name: string }
  | { type: 'offer'; item_id: string; offer: Offer }
  | { type: 'notification' }

type Status = 'off' | 'connecting' | 'open' | 'closed'

type RealtimeState = {
  status: Status
  unread: number // 相手からの新しいメッセージがある、やりとりの数 + 返事待ちの値下げのお願いの数
  refreshUnread: () => Promise<void>
  notices: number // まだ読んでいないお知らせの数
  refreshNotices: () => Promise<void>
  subscribe: (fn: (ev: RealtimeEvent) => void) => () => void
  sendTyping: (itemId: string, askerId: string) => void
}

const RealtimeContext = createContext<RealtimeState | null>(null)

// http://… → ws://…、https://… → wss://…
function wsURL() {
  return import.meta.env.VITE_API_URL.replace(/^http/, 'ws') + '/ws'
}

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth()
  const uid = user && profile ? user.uid : null
  const [status, setStatus] = useState<Status>('off')
  const [unread, setUnread] = useState(0)
  const [notices, setNotices] = useState(0)
  const wsRef = useRef<WebSocket | null>(null)
  const listeners = useRef(new Set<(ev: RealtimeEvent) => void>())

  const refreshUnread = useCallback(async () => {
    try {
      const [messages, offers] = await Promise.all([
        apiFetch<{ count: number }>('/me/unread'),
        apiFetch<Offer[]>('/me/offers'),
      ])
      setUnread(messages.count + offers.length)
    } catch {
      // 読めなくても、次のメッセージのときにまた読む
    }
  }, [])

  const refreshNotices = useCallback(async () => {
    try {
      const data = await apiFetch<{ count: number }>('/me/notifications/unread')
      setNotices(data.count)
    } catch {
      // 読めなくても、次のお知らせのときにまた読む
    }
  }, [])

  // ログインしている(DB に登録済みの)あいだ、WebSocket をつないでおく。切れたら自動でつなぎ直す
  useEffect(() => {
    if (!uid) return
    let stopped = false
    let retry = 0
    let timer: number | undefined

    const connect = () => {
      if (stopped) return
      setStatus('connecting')
      const ws = new WebSocket(wsURL())
      wsRef.current = ws

      // つながったら、最初にログインの証明書(ID トークン)を送る
      ws.onopen = async () => {
        const token = await auth.currentUser?.getIdToken()
        if (!token) {
          ws.close()
          return
        }
        ws.send(JSON.stringify({ type: 'auth', token }))
      }

      ws.onmessage = (e) => {
        let ev: RealtimeEvent | { type: 'ready' }
        try {
          ev = JSON.parse(e.data)
        } catch {
          return
        }
        if (ev.type === 'ready') {
          retry = 0
          setStatus('open')
          refreshUnread()
          refreshNotices()
          return
        }
        if (ev.type === 'notification') {
          refreshNotices()
          return
        }
        if ((ev.type === 'message' && ev.message.sender_id !== uid) || ev.type === 'offer') refreshUnread()
        listeners.current.forEach((fn) => fn(ev as RealtimeEvent))
      }

      // 切れたら、1秒 → 2秒 → 4秒 …(最大15秒)待ってつなぎ直す
      ws.onclose = () => {
        if (wsRef.current === ws) wsRef.current = null
        if (stopped) return
        setStatus('closed')
        const delay = Math.min(15000, 1000 * 2 ** retry)
        retry++
        timer = window.setTimeout(connect, delay)
      }
    }

    connect() // 新着の数は、つながったとき(ready)に読む
    return () => {
      stopped = true
      window.clearTimeout(timer)
      wsRef.current?.close()
      wsRef.current = null
    }
  }, [uid, refreshUnread, refreshNotices])

  const subscribe = useCallback((fn: (ev: RealtimeEvent) => void) => {
    listeners.current.add(fn)
    return () => {
      listeners.current.delete(fn)
    }
  }, [])

  const sendTyping = useCallback((itemId: string, askerId: string) => {
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'typing', item_id: itemId, asker_id: askerId }))
    }
  }, [])

  const value: RealtimeState = {
    status: uid ? status : 'off',
    unread: uid ? unread : 0,
    refreshUnread,
    notices: uid ? notices : 0,
    refreshNotices,
    subscribe,
    sendTyping,
  }
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
}

export function useRealtime() {
  const ctx = useContext(RealtimeContext)
  if (!ctx) throw new Error('useRealtime は RealtimeProvider の中で使ってください')
  return ctx
}