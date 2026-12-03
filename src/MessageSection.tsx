import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { apiFetch } from './api'
import { useAuth } from './auth'
import { useRealtime } from './realtime'
import type { Item, Message } from './types'

function formatTime(s: string) {
  return new Date(s).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

// 商品詳細の下に出す、出品者との1対1のメッセージ欄
export default function MessageSection({ item }: { item: Item }) {
  const { user } = useAuth()
  const location = useLocation()
  const [params] = useSearchParams()
  const isSeller = !!user && user.uid === item.seller_id
  // 出品者は URL の ?asker= で相手を選ぶ。それ以外の人は自分のやりとり
  const askerId = isSeller ? params.get('asker') ?? '' : user?.uid ?? ''
  const canLoad = !!user && askerId !== '' && askerId !== (isSeller ? user?.uid : '')

  const [messages, setMessages] = useState<Message[] | null>(null)
  const [error, setError] = useState('')
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const { status, subscribe, sendTyping, refreshUnread } = useRealtime()
  const [typingName, setTypingName] = useState('') // 「〇〇さんが入力中…」
  const typingTimer = useRef<number | undefined>(undefined)
  const lastTypingSent = useRef(0)

  const path = `/items/${item.id}/messages` + (isSeller ? `?asker=${encodeURIComponent(askerId)}` : '')

  // 読み込む(開いた = 読んだ、になるので、ヘッダーの新着の数も読み直す)
  const load = useCallback(async () => {
    try {
      setMessages(await apiFetch<Message[]>(path))
      setError('')
      refreshUnread()
    } catch (e) {
      setError((e as Error).message)
    }
  }, [path, refreshUnread])

  useEffect(() => {
    if (canLoad) load()
  }, [canLoad, load])

  // WebSocket で届いたもののうち、このやりとりのものだけ使う
  useEffect(() => {
    if (!canLoad) return
    const unsubscribe = subscribe((ev) => {
     if ((ev.type !== 'message' && ev.type !== 'typing') || ev.item_id !== item.id || ev.asker_id !== askerId) return
      if (ev.type === 'message') {
        setTypingName('')
        load()
      } else if (ev.type === 'typing') {
        setTypingName(ev.user_name)
        window.clearTimeout(typingTimer.current)
        typingTimer.current = window.setTimeout(() => setTypingName(''), 3000)
      }
    })
    return () => {
      unsubscribe()
      window.clearTimeout(typingTimer.current)
    }
  }, [canLoad, subscribe, item.id, askerId, load])

  // 打っているあいだ、相手に「入力中」を伝える(2秒に1回まで)
  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setBody(e.target.value)
    const now = Date.now()
    if (now - lastTypingSent.current > 2000) {
      lastTypingSent.current = now
      sendTyping(item.id, askerId)
    }
  }

  const handleSend = async (e: FormEvent) => {
    e.preventDefault()
    const text = body.trim()
    if (!text) return
    setSending(true)
    setError('')
    try {
      const m = await apiFetch<Message>(`/items/${item.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: text, asker_id: isSeller ? askerId : '' }),
      })
      // WebSocket で同じメッセージが届くこともあるので、重ならないようにする
      setMessages((prev) => (prev?.some((x) => x.id === m.id) ? prev : [...(prev ?? []), m]))
      setBody('')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSending(false)
    }
  }

  if (!user) {
    return (
      <section className="section">
        <h2 className="section-title">出品者に質問する</h2>
        <p className="muted">
          <Link to="/login" state={{ from: location.pathname }} className="text-link">ログイン</Link>
          すると、出品者に質問できます
        </p>
      </section>
    )
  }

  if (isSeller && !askerId) {
    return (
      <section className="section">
        <h2 className="section-title">質問</h2>
        <p className="muted">届いた質問は、マイページの「やりとり」から確認できます</p>
      </section>
    )
  }

  const partnerName = isSeller
    ? messages?.find((m) => m.sender_id === askerId)?.sender_name ?? '購入希望者'
    : item.seller_name

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">{isSeller ? `${partnerName} さんとのやりとり` : '出品者に質問する'}</h2>
        <span className={status === 'open' ? 'live live-on' : 'live'}>
          {status === 'open' ? 'リアルタイム' : status === 'closed' ? 'つなぎ直しています…' : '接続中…'}
        </span>
        <button type="button" className="btn btn-small" onClick={() => load()}>更新</button>
      </div>
      <p className="fine-print">
        {isSeller ? 'このやりとりは、あなたと相手だけが見られます' : `やりとりは、あなたと出品者(${partnerName} さん)だけが見られます`}
      </p>

      {!messages && !error && <p className="muted">読み込み中…</p>}
      {messages && messages.length === 0 && (
        <p className="muted">{isSeller ? 'まだメッセージはありません' : 'サイズ感や状態など、気になることを聞いてみましょう'}</p>
      )}

      {messages && messages.length > 0 && (
        <div className="bubbles">
          {messages.map((m) => {
            const mine = m.sender_id === user.uid
            return (
              <div key={m.id} className={mine ? 'bubble-wrap mine' : 'bubble-wrap'}>
                <span className="bubble-meta">
                  {mine ? 'あなた' : m.sender_name}　{formatTime(m.created_at)}
                </span>
                <div className="bubble">{m.body}</div>
              </div>
            )
          })}
        </div>
      )}

      {typingName && <p className="muted typing">{typingName} さんが入力中…</p>}

      <form onSubmit={handleSend} style={{ display: 'grid', gap: 8 }}>
        <textarea
          aria-label="メッセージ"
          value={body}
          onChange={handleChange}
          rows={3}
          maxLength={1000}
          placeholder={isSeller ? '返信を入力' : '例: 身長175cmですが、着丈は短くないですか?'}
        />
        {error && <p className="error">{error}</p>}
        <button type="submit" className="btn" style={{ justifySelf: 'end' }} disabled={sending || body.trim() === ''}>
          {sending ? '送信中…' : '送信する'}
        </button>
      </form>
    </section>
  )
}