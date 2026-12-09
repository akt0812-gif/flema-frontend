import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiFetch } from '../api'
import { useAuth } from '../auth'
import ItemCard from '../ItemCard'
import { ReviewCard } from '../TradeSection'
import type { PublicProfile } from '../types'

// 出品者のページ(/users/:id)。出品した服・評価・自己紹介
export default function UserPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const [profile, setProfile] = useState<PublicProfile | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    apiFetch<PublicProfile>(`/users/${id}`)
      .then((p) => {
        if (!cancelled) setProfile(p)
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  if (error) return <p className="container error">{error}</p>
  if (!profile) return <p className="container muted">読み込み中…</p>

  const isMe = user?.uid === profile.id
  const onSale = profile.items.filter((it) => it.status === 'on_sale').length

  return (
    <main className="container">
      <div className="profile-head">
        <span className="profile-avatar" aria-hidden="true">
          {profile.name.slice(0, 1)}
        </span>
        <div className="profile-text">
          <h1 className="page-title" style={{ margin: 0 }}>{profile.name} さん</h1>
          <p className="profile-counts">
            <span className="review-rating is-good">良かった {profile.good_count}</span>
            <span className="review-rating is-bad">残念だった {profile.bad_count}</span>
            <span className="muted">販売中 {onSale}着</span>
          </p>
        </div>
        {isMe && (
          <Link to="/mypage" className="btn btn-small">
            プロフィールを編集する
          </Link>
        )}
      </div>

      <p className={profile.bio ? 'profile-bio' : 'profile-bio muted'}>{profile.bio || 'まだ自己紹介はありません。'}</p>

      <section className="section" style={{ marginTop: 28 }}>
        <h2 className="section-title">出品した服</h2>
        {profile.items.length === 0 ? (
          <p className="muted">まだ出品していません。</p>
        ) : (
          <div className="grid">
            {profile.items.map((it) => (
              <ItemCard key={it.id} item={it} />
            ))}
          </div>
        )}
      </section>

      <section className="section" style={{ marginTop: 28 }}>
        <h2 className="section-title">取引の評価</h2>
        {profile.reviews.length === 0 ? (
          <p className="muted">まだ評価はありません。</p>
        ) : (
          <div className="review-list">
            {profile.reviews.map((rv, i) => (
              <ReviewCard
                key={i}
                title={`${rv.role === 'buyer' ? '購入者' : '出品者'} ${rv.reviewer_name} さん・「${rv.item_title}」`}
                review={rv}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  )
}