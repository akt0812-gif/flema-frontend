import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api'
import { useAuth } from '../auth'
import { kindLabel } from '../catalog'
import type { Item, ReportedItem } from '../types'

type Tab = 'pending' | 'reports'

// 管理者ページ(/admin)。AI のチェックで確認待ちになった出品と、通報された出品を見る
export default function AdminPage() {
  const { profile } = useAuth()
  const [tab, setTab] = useState<Tab>('pending')
  const [pending, setPending] = useState<Item[] | null>(null)
  const [reports, setReports] = useState<ReportedItem[] | null>(null)
  const [error, setError] = useState('')

  const isAdmin = profile?.role === 'admin'

  const load = useCallback(async () => {
    try {
      const [p, r] = await Promise.all([apiFetch<Item[]>('/admin/items'), apiFetch<ReportedItem[]>('/admin/reports')])
      setPending(p)
      setReports(r)
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }, [])

  useEffect(() => {
    if (isAdmin) load()
  }, [isAdmin, load])

  if (!profile) return <p className="container muted">読み込み中…</p>
  if (!isAdmin) return <p className="container muted">このページは管理者だけが見られます。</p>

  return (
    <main className="container">
      <h1 className="page-title">管理者ページ</h1>
      <div className="segmented" role="group" aria-label="表示する一覧" style={{ marginBottom: 24 }}>
        <button type="button" aria-pressed={tab === 'pending'} onClick={() => setTab('pending')}>
          確認待ち{pending ? `(${pending.length})` : ''}
        </button>
        <button type="button" aria-pressed={tab === 'reports'} onClick={() => setTab('reports')}>
          通報{reports ? `(${reports.length})` : ''}
        </button>
      </div>

      {error && <p className="error">{error}</p>}

      {tab === 'pending' &&
        (!pending ? (
          <p className="muted">読み込み中…</p>
        ) : pending.length === 0 ? (
          <p className="muted">確認待ちの出品はありません。</p>
        ) : (
          <div className="admin-list">
            {pending.map((it) => (
              <AdminRow key={it.id} item={it} onDone={load} approve defaultReason={it.moderation_note}>
                <p className="admin-note">
                  <span className="ai-badge">AI の判断</span>
                  {it.moderation_note || '(理由なし)'}
                </p>
              </AdminRow>
            ))}
          </div>
        ))}

      {tab === 'reports' &&
        (!reports ? (
          <p className="muted">読み込み中…</p>
        ) : reports.length === 0 ? (
          <p className="muted">対応していない通報はありません。</p>
        ) : (
          <div className="admin-list">
            {reports.map(({ item, reports: rs }) => (
              <AdminRow key={item.id} item={item} onDone={load} resolve defaultReason={`通報を確認し、「${rs[0].reason_label}」のため取り下げました`}>
                <ul className="admin-reports">
                  {rs.map((rp, i) => (
                    <li key={i}>
                      <strong>{rp.reason_label}</strong>
                      {rp.comment && `「${rp.comment}」`}
                      <span className="muted">({rp.reporter_name} さん)</span>
                    </li>
                  ))}
                </ul>
              </AdminRow>
            ))}
          </div>
        ))}
    </main>
  )
}

// 1つの出品の行。公開・問題なし・却下のボタンと、却下の理由の入力欄
function AdminRow({
  item,
  onDone,
  approve,
  resolve,
  defaultReason,
  children,
}: {
  item: Item
  onDone: () => void
  approve?: boolean
  resolve?: boolean
  defaultReason: string
  children: ReactNode
}) {
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState(defaultReason)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const post = async (path: string, body?: object) => {
    setBusy(true)
    setError('')
    try {
      await apiFetch(`/admin/items/${item.id}/${path}`, { method: 'POST', body: JSON.stringify(body ?? {}) })
      onDone()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="admin-row">
      <img src={item.image_url} alt={item.title} className="admin-photo" />
      <div className="admin-body">
        <div>
          <Link to={`/items/${item.id}`} className="admin-title">
            {item.title}
          </Link>
          <p className="muted admin-meta">
            {item.seller_name} さん / {kindLabel(item)} / ¥{item.price.toLocaleString()}
          </p>
        </div>
        {children}
        {rejecting ? (
          <div className="admin-reject">
            <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={100} aria-label="却下の理由(出品者に届きます)" />
            <button type="button" className="btn btn-small btn-danger" onClick={() => post('reject', { reason })} disabled={busy || !reason.trim()}>
              却下する
            </button>
            <button type="button" className="text-button" onClick={() => setRejecting(false)} disabled={busy}>
              やめる
            </button>
          </div>
        ) : (
          <div className="admin-actions">
            {approve && (
              <button type="button" className="btn btn-small btn-primary" onClick={() => post('approve')} disabled={busy}>
                公開する
              </button>
            )}
            {resolve && (
              <button type="button" className="btn btn-small" onClick={() => post('resolve-reports')} disabled={busy}>
                問題なし
              </button>
            )}
            <button type="button" className="btn btn-small" onClick={() => setRejecting(true)} disabled={busy}>
              {resolve ? '取り下げる(却下)' : '却下する'}
            </button>
          </div>
        )}
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  )
}