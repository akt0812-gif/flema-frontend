import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api'
import { useAuth } from '../auth'
import type { Item } from '../types'

type Tab = 'selling' | 'purchased'

export default function MyPage() {
  const { profile } = useAuth()
  const [tab, setTab] = useState<Tab>('selling')
  const [items, setItems] = useState<Item[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    apiFetch<Item[]>(tab === 'selling' ? '/me/items' : '/me/purchases')
      .then((data) => {
        if (!cancelled) {
          setItems(data)
          setError('')
        }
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
    setError('')
  }

  return (
    <main className="container">
      <h2 style={{ marginTop: 0 }}>{profile ? `${profile.name} さんのマイページ` : 'マイページ'}</h2>

      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        <TabButton active={tab === 'selling'} onClick={() => changeTab('selling')}>出品した商品</TabButton>
        <TabButton active={tab === 'purchased'} onClick={() => changeTab('purchased')}>購入した商品</TabButton>
      </div>

      {error && <p className="error">{error}</p>}
      {!items && !error && <p>読み込み中...</p>}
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