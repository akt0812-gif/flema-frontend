import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from './api'
import { useAuth } from './auth'
import type { AppUser } from './types'

// マイページの「自己紹介」。出品者のページに出る
export default function ProfileEditor() {
  const { user, profile, reloadProfile } = useAuth()
  const [bio, setBio] = useState(profile?.bio ?? '')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  if (!user || !profile) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setMessage('')
    setError('')
    try {
      await apiFetch<AppUser>('/me/profile', { method: 'POST', body: JSON.stringify({ bio }) })
      await reloadProfile()
      setMessage('保存しました')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="panel profile-editor" onSubmit={handleSubmit}>
      <div className="section-head">
        <h2 className="section-title">自己紹介</h2>
        <Link to={`/users/${user.uid}`} className="text-link" style={{ fontSize: '0.9rem' }}>
          自分のページを見る
        </Link>
      </div>
      <textarea
        value={bio}
        onChange={(e) => {
          setBio(e.target.value)
          setMessage('')
        }}
        rows={3}
        maxLength={300}
        placeholder="例: 平日の夜に発送します。きれいめの服が多めです。"
      />
      <div className="profile-editor-foot">
        <button type="submit" className="btn btn-small" disabled={saving || bio === profile.bio}>
          {saving ? '保存しています…' : '保存する'}
        </button>
        {message && <span className="muted">{message}</span>}
        {error && <span className="error">{error}</span>}
      </div>
    </form>
  )
}