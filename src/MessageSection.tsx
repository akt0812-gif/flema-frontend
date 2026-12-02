import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { apiFetch } from './api'
import { useAuth } from './auth'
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

  const path = `/items/${item.id}/messages` + (isSeller ? `?asker=${encodeURIComponent(askerId)}` : '')

  const load = useCallback(async () => {
    try {
      setMessages(await apiFetch<Message[]>(path))
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }, [path])

  useEffect(() => {
    if (canLoad) load()
  }, [canLoad, load])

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
      setMessages((prev) => [...(prev ?? []), m])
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

      <form onSubmit={handleSend} style={{ display: 'grid', gap: 8 }}>
        <textarea
          aria-label="メッセージ"
          value={body}
          onChange={(e) => setBody(e.target.value)}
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