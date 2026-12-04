import { useState, type FormEvent } from 'react'
import { apiFetch } from './api'
import { useAuth } from './auth'
import type { Item } from './types'

const REASONS = [
  ['fake', '偽物の疑い'],
  ['inappropriate', '不適切な写真・内容'],
  ['personal', '個人情報・外での取引の誘い'],
  ['other', 'その他'],
] as const

// 商品の詳細のいちばん下の「この出品を通報する」。押すと理由を選ぶ欄が開く
export default function ReportSection({ item }: { item: Item }) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [comment, setComment] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  // ログインしていない人・自分の出品・公開されていない出品には出さない
  if (!user || user.uid === item.seller_id || (item.status !== 'on_sale' && item.status !== 'sold')) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSending(true)
    setError('')
    try {
      await apiFetch(`/items/${item.id}/report`, { method: 'POST', body: JSON.stringify({ reason, comment }) })
      setDone(true)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSending(false)
    }
  }

  if (done) return <p className="muted report-done">通報しました。管理者が確認します。ご協力ありがとうございます。</p>

  if (!open) {
    return (
      <button type="button" className="text-button report-open" onClick={() => setOpen(true)}>
        この出品を通報する
      </button>
    )
  }

  return (
    <form className="panel report-form" onSubmit={handleSubmit}>
      <div className="section-head">
        <h2 className="section-title">この出品を通報する</h2>
        <button type="button" className="text-button" onClick={() => setOpen(false)}>
          やめる
        </button>
      </div>
      <div className="report-reasons" role="radiogroup" aria-label="通報の理由">
        {REASONS.map(([id, label]) => (
          <label key={id} className="report-reason">
            <input type="radio" name="report-reason" value={id} checked={reason === id} onChange={() => setReason(id)} />
            {label}
          </label>
        ))}
      </div>
      <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} maxLength={200} placeholder="気づいたこと(任意)" />
      {error && <p className="error">{error}</p>}
      <button type="submit" className="btn btn-small" style={{ justifySelf: 'start' }} disabled={sending || !reason}>
        {sending ? '送っています…' : '通報する'}
      </button>
      <p className="fine-print">通報した人の名前は、出品者には伝わりません。</p>
    </form>
  )
}