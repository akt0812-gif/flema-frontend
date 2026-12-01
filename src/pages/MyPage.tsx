import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api'
import { useAuth } from '../auth'
import type { Item, Thread } from '../types'

type Tab = 'selling' | 'purchased' | 'threads'

export default function MyPage() {
  const { user, profile } = useAuth()
  const [tab, setTab] = useState<Tab>('selling')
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
        : apiFetch<Item[]>(tab === 'selling' ? '/me/items' : '/me/purchases').then((data) => {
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
    setTab(next)
    setItems(null)
    setThreads(null)
    setError('')
  }

  const loading = !error && (tab === 'threads' ? !threads : !items)

  return (
    <main className="container">
      <h2 style={{ marginTop: 0 }}>{profile ? `${profile.name} さんのマイページ` : 'マイページ'}</h2>

      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        <TabButton active={tab === 'selling'} onClick={() => changeTab('selling')}>出品した商品</TabButton>
        <TabButton active={tab === 'purchased'} onClick={() => changeTab('purchased')}>購入した商品</TabButton>
        <TabButton active={tab === 'threads'} onClick={() => changeTab('threads')}>やりとり</TabButton>
      </div>

      {error && <p className="error">{error}</p>}
      {loading && <p>読み込み中...</p>}

      {tab !== 'threads' && (
        <>
          {items && items.length === 0 && (
            <p className="muted">{tab === 'selling' ? 'まだ出品していません' : 'まだ購入していません'}</p>
          )}
          <div className="grid">
            {items?.map((item) => (
              <Link key={item.id} to={`/items/${item.id}`} className="card">
                <img src={item.image_url} alt={item.title} loading="lazy" />
                {item.status === 'sold' && <span className="sold">SOLD</span>}
                <div className="price">¥{item.price.toLocaleString()}</div>
                <div className="card-title">{item.title}</div>
              </Link>
            ))}
          </div>
        </>
      )}

      {tab === 'threads' && (
        <>
          {threads && threads.length === 0 && <p className="muted">まだやりとりはありません</p>}
          <div>
            {threads?.map((t) => {
              const iAmSeller = t.seller_id === user?.uid
              const to = iAmSeller ? `/items/${t.item_id}?asker=${encodeURIComponent(t.asker_id)}` : `/items/${t.item_id}`
              return (
                <Link
                  key={`${t.item_id}-${t.asker_id}`}
                  to={to}
                  style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #222' }}
                >
                  <img
                    src={t.item_image_url}
                    alt=""
                    style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 8, flexShrink: 0 }}
                  />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>{t.item_title}</div>
                    <div className="muted">
                      {iAmSeller ? `${t.asker_name} さんからの質問` : `出品者 ${t.seller_name} さんとのやりとり`}
                    </div>
                    <div className="card-title muted">{t.last_body}</div>
                  </div>
                </Link>
              )
            })}
          </div>
        </>
      )}
    </main>
  )
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      style={active ? { background: '#f2f2f2', color: '#111', borderColor: '#f2f2f2' } : undefined}
    >
      {children}
    </button>
  )
}