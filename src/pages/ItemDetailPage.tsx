import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { apiFetch } from '../api'
import type { Item } from '../types'

export default function ItemDetailPage() {
  const { id } = useParams()
  const [item, setItem] = useState<Item | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    apiFetch<Item>(`/items/${id}`)
      .then((data) => {
        if (!cancelled) setItem(data)
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  if (error) return <p className="container error">{error}</p>
  if (!item) return <p className="container">読み込み中...</p>

  const measures = (
    [
      ['着丈', item.length_cm],
      ['身幅', item.width_cm],
      ['肩幅', item.shoulder_cm],
      ['袖丈', item.sleeve_cm],
    ] as const
  ).filter(([, v]) => v !== null)

  return (
    <main className="container detail">
      <div style={{ position: 'relative' }}>
        <img src={item.image_url} alt={item.title} className="detail-image" />
        {item.status === 'sold' && <span className="sold">SOLD</span>}
      </div>
      <div className="form">
        <h1 style={{ margin: 0 }}>{item.title}</h1>
        <p className="price" style={{ margin: 0, fontSize: '1.8rem' }}>¥{item.price.toLocaleString()}</p>
        <p style={{ margin: 0 }}>
          サイズ: {item.size_label}
          {measures.length > 0 && <span className="muted">(実寸あり)</span>}
        </p>
        {measures.length > 0 && (
          <p className="muted" style={{ margin: 0 }}>
            {measures.map(([label, v]) => `${label} ${v}cm`).join(' / ')}
          </p>
        )}
        {item.brand && <p style={{ margin: 0 }}>ブランド: {item.brand}</p>}
        <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{item.description}</p>
        <p className="muted" style={{ margin: 0 }}>出品者: {item.seller_name}</p>
        <p className="muted">購入・試着・質問は準備中です</p>
      </div>
    </main>
  )
}