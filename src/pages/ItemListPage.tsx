import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { apiFetch } from '../api'
import ItemCard from '../ItemCard'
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
      <h1 className="page-title">{q ? `「${q}」の検索結果` : '新着の服'}</h1>
      {error && <p className="error">{error}</p>}
      {!items && !error && <p className="muted">読み込み中…</p>}
      {items && items.length === 0 && (
        <div className="empty">
          <p>
            {q
              ? `「${q}」に合う服は見つかりませんでした。別の言葉で探してみてください。`
              : 'まだ出品がありません。右上の「出品」から最初の1着を出品できます。'}
          </p>
        </div>
      )}
      <div className="grid">
        {items?.map((item) => (
          <ItemCard key={item.id} item={item} />
        ))}
      </div>
    </main>
  )
}