import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api'
import { useRealtime } from '../realtime'
import type { Notification } from '../types'

function formatTime(s: string) {
  return new Date(s).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

// お知らせの一覧。開いたら全部読んだことにする
export default function NotificationsPage() {
  const { refreshNotices } = useRealtime()
  const [list, setList] = useState<Notification[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    apiFetch<Notification[]>('/me/notifications')
      .then(async (data) => {
        if (cancelled) return
        setList(data)
        if (data.some((n) => n.unread)) {
          await apiFetch('/me/notifications/read', { method: 'POST' })
          refreshNotices()
        }
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [refreshNotices])

  return (
    <main className="container" style={{ maxWidth: 720 }}>
      <h1 className="page-title">お知らせ</h1>
      {error && <p className="error">{error}</p>}
      {!list && !error && <p className="muted">読み込み中…</p>}
      {list && list.length === 0 && (
        <div className="empty">
          <p>お知らせはまだありません。服が売れたときや、いいね・カートに入れた服が値下げされたときに、ここでお知らせします。</p>
        </div>
      )}
      {list?.map((n) => (
        <Link key={n.id} to={`/items/${n.item_id}`} className="thread">
          <img src={n.item_image_url} alt="" />
          <div className="thread-body">
            <span className="thread-title">
              {n.unread && <span className="unread-dot" aria-label="新着" />}
              {n.body}
            </span>
            <span className="muted">{formatTime(n.created_at)}</span>
          </div>
        </Link>
      ))}
    </main>
  )
}