import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiFetch } from '../api'
import { useAuth } from '../auth'
import type { Item } from '../types'
import SellPage from './SellPage'

// 出品した服の編集(出品の画面を、今の値を入れた状態で使う)
export default function EditItemPage() {
  const { id } = useParams()
  const { user } = useAuth()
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
  if (!item) return <p className="container muted">読み込み中…</p>
  if (item.seller_id !== user?.uid) return <p className="container error">自分の出品だけ編集できます</p>
  if (item.status === 'sold') {
    return (
      <p className="container muted">
        売れた服は編集できません。<Link to={`/items/${item.id}`} className="text-link">商品に戻る</Link>
      </p>
    )
  }
  return <SellPage editing={item} />
}