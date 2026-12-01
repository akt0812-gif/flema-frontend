import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { apiFetch } from './api'
import { useAuth } from './auth'
import { formatMeasure, sellerMeasures } from './measures'
import type { FitAdvice, Item, SizeEstimate } from './types'

const VERDICT_LABELS = { small: '小さめ', just: 'ちょうどいい', large: '大きめ' } as const
const VERDICT_COLORS = { small: '#f5a623', just: '#3fb950', large: '#7aa7ff' } as const

const sectionStyle: CSSProperties = { borderTop: '1px solid #333', paddingTop: 16, display: 'grid', gap: 12 }
const boxStyle: CSSProperties = { background: '#1b1b1b', border: '1px solid #333', borderRadius: 8, padding: 12, display: 'grid', gap: 6 }
const badgeStyle: CSSProperties = {
  justifySelf: 'start',
  padding: '2px 8px',
  borderRadius: 999,
  background: '#2a2340',
  color: '#c4b5fd',
  fontSize: '0.75rem',
  fontWeight: 700,
}

export default function SizeSection({ item }: { item: Item }) {
  const { user } = useAuth()
  const location = useLocation()
  const hasSellerMeasures = sellerMeasures(item).length > 0

  const [estimate, setEstimate] = useState<SizeEstimate | null>(null)
  const [loadingEstimate, setLoadingEstimate] = useState(false)
  const [estimateError, setEstimateError] = useState('')

  const [height, setHeight] = useState('')
  const [usualSize, setUsualSize] = useState('M')
  const [preference, setPreference] = useState('regular')
  const [advice, setAdvice] = useState<FitAdvice | null>(null)
  const [loadingAdvice, setLoadingAdvice] = useState(false)
  const [adviceError, setAdviceError] = useState('')

  // 保存してある AI の目安を読む(出品者の実寸がある商品は読まない)
  useEffect(() => {
    if (hasSellerMeasures) return
    let cancelled = false
    apiFetch<{ estimate: SizeEstimate | null }>(`/items/${item.id}/size-estimate`)
      .then((data) => {
        if (!cancelled) setEstimate(data.estimate)
      })
      .catch(() => {
        // 読めなくても、ボタンから作り直せるので何もしない
      })
    return () => {
      cancelled = true
    }
  }, [item.id, hasSellerMeasures])

  const handleEstimate = async () => {
    setLoadingEstimate(true)
    setEstimateError('')
    try {
      const data = await apiFetch<{ estimate: SizeEstimate | null }>(`/items/${item.id}/size-estimate`, { method: 'POST' })
      setEstimate(data.estimate)
    } catch (e) {
      setEstimateError((e as Error).message)
    } finally {
      setLoadingEstimate(false)
    }
  }

  const handleAdvice = async (e: FormEvent) => {
    e.preventDefault()
    setAdviceError('')
    const h = Number(height)
    if (!Number.isInteger(h) || h < 120 || h > 220) {
      setAdviceError('身長は120〜220cmの整数で入力してください')
      return
    }
    setLoadingAdvice(true)
    setAdvice(null)
    try {
      const data = await apiFetch<FitAdvice>(`/items/${item.id}/fit-advice`, {
        method: 'POST',
        body: JSON.stringify({ height_cm: h, usual_size: usualSize, preference }),
      })
      setAdvice(data)
      // 判定のついでに AI の目安が作られていたら、表示にも出す
      if (!hasSellerMeasures && !estimate) {
        const saved = await apiFetch<{ estimate: SizeEstimate | null }>(`/items/${item.id}/size-estimate`)
        setEstimate(saved.estimate)
      }
    } catch (err) {
      setAdviceError((err as Error).message)
    } finally {
      setLoadingAdvice(false)
    }
  }

  return (
    <section style={sectionStyle}>
      <h3 style={{ margin: 0 }}>サイズ感</h3>

      {!hasSellerMeasures &&
        (estimate ? (
          <div style={boxStyle}>
            <span style={badgeStyle}>AI による目安</span>
            <p style={{ margin: 0 }}>{estimate.measures.map((m) => formatMeasure(m, true)).join(' / ')}</p>
            <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>{estimate.note}</p>
            <p className="muted" style={{ margin: 0, fontSize: '0.75rem' }}>
              写真・サイズ表記・ブランドから AI が推定した目安です。実際の寸法とは違うことがあります。
            </p>
          </div>
        ) : user ? (
          <button type="button" onClick={handleEstimate} disabled={loadingEstimate} style={{ justifySelf: 'start' }}>
            {loadingEstimate ? 'AI が推定しています…' : 'AI で実寸の目安を見る'}
          </button>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            実寸の記載がありません。
            <Link to="/login" state={{ from: location.pathname }} style={{ color: '#7aa7ff' }}>ログイン</Link>
            すると、AI で目安を見られます
          </p>
        ))}
      {estimateError && <p className="error">{estimateError}</p>}

      {user && (
        <form onSubmit={handleAdvice} style={{ ...boxStyle, gap: 10 }}>
          <strong>自分に合うか AI に聞く</strong>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
            <label style={{ display: 'grid', gap: 4 }}>
              身長(cm)
              <input type="number" min={120} max={220} value={height} onChange={(e) => setHeight(e.target.value)} placeholder="170" />
            </label>
            <label style={{ display: 'grid', gap: 4 }}>
              普段のサイズ
              <select value={usualSize} onChange={(e) => setUsualSize(e.target.value)}>
                {['S', 'M', 'L', 'XL'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label style={{ display: 'grid', gap: 4 }}>
              好きな着方
              <select value={preference} onChange={(e) => setPreference(e.target.value)}>
                <option value="tight">ぴったりめ</option>
                <option value="regular">ふつう</option>
                <option value="loose">ゆったりめ</option>
              </select>
            </label>
          </div>
          <button type="submit" disabled={loadingAdvice || height === ''} style={{ justifySelf: 'start' }}>
            {loadingAdvice ? 'AI が考えています…' : '合うか聞く'}
          </button>
          {adviceError && <p className="error">{adviceError}</p>}
          {advice && (
            <div style={{ display: 'grid', gap: 4 }}>
              <span style={{ fontWeight: 700, color: VERDICT_COLORS[advice.verdict] }}>
                このサイズは、あなたには「{VERDICT_LABELS[advice.verdict]}」
              </span>
              <p style={{ margin: 0 }}>{advice.advice}</p>
            </div>
          )}
          <p className="muted" style={{ margin: 0, fontSize: '0.75rem' }}>入力した身長などは保存しません。</p>
        </form>
      )}
    </section>
  )
}