import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from './api'
import { useAuth } from './auth'
import type { AppUser, PublicProfile } from './types'

const PREFERENCES = [
  ['tight', 'ぴったりめ'],
  ['regular', 'ふつう'],
  ['loose', 'ゆったりめ'],
] as const

const preferenceLabel = (id: string) => PREFERENCES.find(([key]) => key === id)?.[1] ?? ''

// マイページの一番上。ふだんはプロフィールとして見せて、「プロフィールを編集」で
// 自己紹介とサイズの設定(身長・いつものサイズ・いつもの着方)をまとめて直す
export default function MyProfile() {
  const { user, profile, reloadProfile } = useAuth()
  const [editing, setEditing] = useState(false)
  const [counts, setCounts] = useState<{ good: number; bad: number; onSale: number } | null>(null)

  // 評価の数と販売中の数は、出品者のページと同じ /users/{id} から取ってくる
  useEffect(() => {
    if (!user) return
    let cancelled = false
    apiFetch<PublicProfile>(`/users/${user.uid}`)
      .then((p) => {
        if (!cancelled)
          setCounts({ good: p.good_count, bad: p.bad_count, onSale: p.items.filter((it) => it.status === 'on_sale').length })
      })
      .catch(() => {
        // 数が取れなくても、プロフィールはそのまま見せる
      })
    return () => {
      cancelled = true
    }
  }, [user])

  if (!user || !profile) return null

  if (editing) {
    return (
      <ProfileForm
        profile={profile}
        onDone={async (saved) => {
          if (saved) await reloadProfile()
          setEditing(false)
        }}
      />
    )
  }

  const size = [
    profile.height_cm ? `${profile.height_cm}cm` : '',
    profile.usual_size,
    preferenceLabel(profile.fit_preference),
  ].filter(Boolean)

  return (
    <section className="my-profile" aria-label="プロフィール">
      <div className="profile-head">
        <span className="profile-avatar" aria-hidden="true">
          {profile.name.slice(0, 1)}
        </span>
        <div className="profile-text">
          <h1 className="page-title" style={{ margin: 0 }}>{profile.name} さん</h1>
          {counts && (
            <p className="profile-counts">
              <span className="review-rating is-good">良かった {counts.good}</span>
              <span className="review-rating is-bad">残念だった {counts.bad}</span>
              <span className="muted">販売中 {counts.onSale}着</span>
            </p>
          )}
        </div>
        <div className="my-profile-actions">
          <button type="button" className="btn btn-small" onClick={() => setEditing(true)}>
            プロフィールを編集
          </button>
          <Link to={`/users/${user.uid}`} className="text-link">
            ほかの人からの見え方
          </Link>
        </div>
      </div>

      <p className={profile.bio ? 'profile-bio' : 'profile-bio muted'}>{profile.bio || 'まだ自己紹介はありません。'}</p>

      <div className="my-profile-size">
        <span className="my-profile-size-label">サイズの設定</span>
        {size.length > 0 ? (
          <span>{size.join('・')}</span>
        ) : (
          <span className="muted">未設定。登録すると、服のページの「自分に合うか AI に聞く」に最初から入ります</span>
        )}
        <span className="muted my-profile-private">自分にだけ表示</span>
      </div>
    </section>
  )
}

// 編集のフォーム。自己紹介とサイズの設定を、1回の「保存する」でまとめて保存する
function ProfileForm({ profile, onDone }: { profile: AppUser; onDone: (saved: boolean) => void }) {
  const [bio, setBio] = useState(profile.bio)
  const [height, setHeight] = useState(profile.height_cm ? String(profile.height_cm) : '')
  const [usualSize, setUsualSize] = useState(profile.usual_size)
  const [preference, setPreference] = useState(profile.fit_preference)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const bioChanged = bio !== profile.bio
  const bodyChanged =
    height !== (profile.height_cm ? String(profile.height_cm) : '') ||
    usualSize !== profile.usual_size ||
    preference !== profile.fit_preference

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    const h = height.trim() === '' ? null : Number(height)
    if (h !== null && (!Number.isInteger(h) || h < 120 || h > 220)) {
      setError('身長は120〜220cmの整数で入力してください')
      return
    }
    setSaving(true)
    try {
      // 変わったほうだけ送る
      if (bioChanged) await apiFetch<AppUser>('/me/profile', { method: 'POST', body: JSON.stringify({ bio }) })
      if (bodyChanged)
        await apiFetch<AppUser>('/me/body', {
          method: 'POST',
          body: JSON.stringify({ height_cm: h, usual_size: usualSize, fit_preference: preference }),
        })
      onDone(true)
    } catch (err) {
      setError((err as Error).message)
      setSaving(false)
    }
  }

  return (
    <form className="panel profile-editor" onSubmit={handleSubmit}>
      <h1 className="section-title">プロフィールを編集</h1>

      <label className="field">
        自己紹介(出品者のページに出ます)
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          rows={3}
          maxLength={300}
          placeholder="例: 平日の夜に発送します。きれいめの服が多めです。"
        />
      </label>

      <h2 className="section-title" style={{ marginTop: 8 }}>サイズの設定</h2>
      <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
        服のページの「自分に合うか AI に聞く」に、最初から入ります。ほかの人には見えません。
      </p>
      <div className="field-row">
        <label className="field">
          身長(cm)
          <input type="number" min={120} max={220} value={height} onChange={(e) => setHeight(e.target.value)} placeholder="170" />
        </label>
        <label className="field">
          いつものサイズ
          <select value={usualSize} onChange={(e) => setUsualSize(e.target.value)}>
            <option value="">選んでください</option>
            {['S', 'M', 'L', 'XL'].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="field">
        <span>いつもの着方</span>
        <div className="segmented" role="group" aria-label="いつもの着方" style={{ justifySelf: 'start' }}>
          {PREFERENCES.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={preference === id} onClick={() => setPreference(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="profile-editor-foot">
        <button type="submit" className="btn btn-small" disabled={saving || (!bioChanged && !bodyChanged)}>
          {saving ? '保存しています…' : '保存する'}
        </button>
        <button type="button" className="text-button" onClick={() => onDone(false)} disabled={saving}>
          キャンセル
        </button>
        {error && <span className="error">{error}</span>}
      </div>
    </form>
  )
}