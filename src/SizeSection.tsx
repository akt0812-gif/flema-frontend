import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { apiFetch } from './api'
import { useAuth } from './auth'
import MeasureList from './MeasureList'
import { sellerMeasures } from './measures'
import type { FitAdvice, Item, SizeEstimate } from './types'

const VERDICT_LABELS = { small: '小さめ', just: 'ちょうどいい', large: '大きめ' } as const

export default function SizeSection({ item }: { item: Item }) {
  const { user, profile } = useAuth()
  const location = useLocation()
  const hasSellerMeasures = sellerMeasures(item).length > 0

  const [estimate, setEstimate] = useState<SizeEstimate | null>(null)
  const [loadingEstimate, setLoadingEstimate] = useState(false)
  const [estimateError, setEstimateError] = useState('')

  const [height, setHeight] = useState('')
  const [usualSize, setUsualSize] = useState('M')
  const [preference, setPreference] = useState('regular')
  const [advice, setAdvice] = useState<FitAdvice | null>(null)

  // マイページのサイズの設定があれば、最初から入れておく(この服だけ変えることもできる)
  const hasBodyProfile = !!profile?.height_cm
  useEffect(() => {
    if (!profile) return
    if (profile.height_cm) setHeight(String(profile.height_cm))
    if (profile.usual_size) setUsualSize(profile.usual_size)
    if (profile.fit_preference) setPreference(profile.fit_preference)
  }, [profile])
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
    <section className="section">
      <h2 className="section-title">サイズ感</h2>

      {!hasSellerMeasures &&
        (estimate ? (
          <div className="panel">
            <span className="ai-badge">AI による目安</span>
            <MeasureList measures={estimate.measures} approx />
            <p className="muted">{estimate.note}</p>
            <p className="fine-print">写真・サイズ表記・ブランドから AI が推定した目安です。実際の寸法とは違うことがあります。</p>
          </div>
        ) : user ? (
          <button type="button" className="btn btn-ai" style={{ justifySelf: 'start' }} onClick={handleEstimate} disabled={loadingEstimate}>
            {loadingEstimate ? 'AI が推定しています…' : 'AI で実寸の目安を見る'}
          </button>
        ) : (
          <p className="muted">
            実寸の記載がありません。
            <Link to="/login" state={{ from: location.pathname }} className="text-link">ログイン</Link>
            すると、AI で目安を見られます
          </p>
        ))}
      {estimateError && <p className="error">{estimateError}</p>}

      {user && (
        <form onSubmit={handleAdvice} className="panel">
          <strong>自分に合うか AI に聞く</strong>
          <p className="muted fit-profile-hint">
            {hasBodyProfile ? (
              <>マイページのサイズの設定を入れています。この服だけ着方を変えることもできます。</>
            ) : (
              <>
                <Link to="/mypage" className="text-link">マイページ</Link>
                で身長・サイズ・着方を登録すると、毎回入力しなくてすみます。
              </>
            )}
          </p>
          <div className="field-row">
            <label className="field">
              身長(cm)
              <input type="number" min={120} max={220} value={height} onChange={(e) => setHeight(e.target.value)} placeholder="170" />
            </label>
            <label className="field">
              普段のサイズ
              <select value={usualSize} onChange={(e) => setUsualSize(e.target.value)}>
                {['S', 'M', 'L', 'XL'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="field">
              好きな着方
              <select value={preference} onChange={(e) => setPreference(e.target.value)}>
                <option value="tight">ぴったりめ</option>
                <option value="regular">ふつう</option>
                <option value="loose">ゆったりめ</option>
              </select>
            </label>
          </div>
          <button type="submit" className="btn btn-ai" style={{ justifySelf: 'start' }} disabled={loadingAdvice || height === ''}>
            {loadingAdvice ? 'AI が考えています…' : '合うか聞く'}
          </button>
          {adviceError && <p className="error">{adviceError}</p>}
          {advice && (
            <div style={{ display: 'grid', gap: 4 }}>
              <p className={`verdict verdict-${advice.verdict}`}>このサイズは、あなたには「{VERDICT_LABELS[advice.verdict]}」</p>
              <p>{advice.advice}</p>
            </div>
          )}
          <p className="fine-print">ここで変えた身長などは保存しません(いつもの設定はマイページで変えられます)。</p>
        </form>
      )}
    </section>
  )
}