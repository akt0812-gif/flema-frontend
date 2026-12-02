import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { apiFetch } from '../api'
import { useAuth } from '../auth'
import ItemCard from '../ItemCard'
import type { Item, Thread } from '../types'

type Tab = 'selling' | 'purchased' | 'liked' | 'threads'

const TABS: [Tab, string][] = [
  ['selling', '出品した商品'],
  ['purchased', '購入した商品'],
  ['liked', 'いいね'],
  ['threads', 'やりとり'],
]

const EMPTY_TEXT: Record<Tab, string> = {
  selling: 'まだ出品していません。右上の「出品」から服を出品できます。',
  purchased: 'まだ購入していません。',
  liked: 'まだいいねした服はありません。気になる服の詳細でハートを押すと、ここに集まります。',
  threads: 'まだやりとりはありません。商品の詳細から出品者に質問できます。',
}

const ITEM_PATHS: Record<Exclude<Tab, 'threads'>, string> = {
  selling: '/me/items',
  purchased: '/me/purchases',
  liked: '/me/likes',
}

export default function MyPage() {
  const { user, profile } = useAuth()
  // 開くタブは URL の ?tab= で決める(ヘッダーの「メッセージ」から ?tab=threads で来られる)
  const [params, setParams] = useSearchParams()
  const tabParam = params.get('tab')
  const tab: Tab = TABS.some(([key]) => key === tabParam) ? (tabParam as Tab) : 'selling'
  const [items, setItems] = useState<Item[] | null>(null)
  const [threads, setThreads] = useState<Thread[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    const request =
      tab === 'threads'
        ? apiFetch<Thread[]>('/me/threads').then((data) => {
            if (!cancelled) setThreads(data)
          })
        : apiFetch<Item[]>(ITEM_PATHS[tab]).then((data) => {
            if (!cancelled) setItems(data)
          })
    request
      .then(() => {
        if (!cancelled) setError('')
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [tab])

  const changeTab = (next: Tab) => {
    if (next === tab) return
    setParams({ tab: next }, { replace: true })
    setItems(null)
    setThreads(null)
    setError('')
  }

  const list = tab === 'threads' ? threads : items
  const loading = !error && !list

  return (
    <main className="container">
      <h1 className="page-title">{profile ? `${profile.name} さんのマイページ` : 'マイページ'}</h1>

      <div className="segmented" role="group" aria-label="表示する一覧" style={{ marginBottom: 28 }}>
        {TABS.map(([key, label]) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => changeTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {error && <p className="error">{error}</p>}
      {loading && <p className="muted">読み込み中…</p>}
      {list && list.length === 0 && (
        <div className="empty">
          <p>{EMPTY_TEXT[tab]}</p>
        </div>
      )}

      {tab !== 'threads' && (
        <div className="grid">
          {items?.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}

      {tab === 'threads' && (
        <div>
          {threads?.map((t) => {
            const iAmSeller = t.seller_id === user?.uid
            const to = iAmSeller ? `/items/${t.item_id}?asker=${encodeURIComponent(t.asker_id)}` : `/items/${t.item_id}`
            return (
              <Link key={`${t.item_id}-${t.asker_id}`} to={to} className="thread">
                <img src={t.item_image_url} alt="" />
                <div className="thread-body">
                  <span className="thread-title">
                    {t.unread && <span className="unread-dot" aria-label="新着" />}
                    {t.item_title}
                  </span>
                  <span className="muted">
                    {iAmSeller ? `${t.asker_name} さんからの質問` : `出品者 ${t.seller_name} さんとのやりとり`}
                  </span>
                  <span className="thread-last">{t.last_body}</span>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </main>
  )
}