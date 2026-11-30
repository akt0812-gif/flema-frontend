import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { apiFetch } from '../api'
import type { Item } from '../types'

export default function ItemListPage() {
  const [params] = useSearchParams()
  const q = params.get('q') ?? ''
  const [items, setItems] = useState<Item[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    apiFetch<Item[]>(`/items${q ? `?q=${encodeURIComponent(q)}` : ''}`)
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
  }, [q])

  return (
    <main className="container">
      <h2>{q ? `「${q}」の検索結果` : '新着の商品'}</h2>
      {error && <p className="error">{error}</p>}
      {!items && !error && <p>読み込み中...</p>}
      {items && items.length === 0 && (
        <p className="muted">{q ? '見つかりませんでした' : 'まだ商品がありません。最初の出品をしてみましょう'}</p>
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