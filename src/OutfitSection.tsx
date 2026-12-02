import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { apiFetch } from './api'
import { useAuth } from './auth'
import type { Item, OutfitStyle, OutfitSuggestion } from './types'

const STYLES: [OutfitStyle, string][] = [
  ['auto', 'おまかせ'],
  ['clean', 'きれいめ'],
  ['casual', 'カジュアル'],
]

// 商品詳細の「AI のコーデ提案」。提案は保存しない(押すたびに作る)
export default function OutfitSection({ item, onTryOn }: { item: Item; onTryOn: (extras: Item[]) => void }) {
  const { user } = useAuth()
  const location = useLocation()
  const [style, setStyle] = useState<OutfitStyle>('auto')
  const [suggestions, setSuggestions] = useState<OutfitSuggestion[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSuggest = async () => {
    setLoading(true)
    setError('')
    setSuggestions(null)
    try {
      const data = await apiFetch<{ suggestions: OutfitSuggestion[] }>(`/items/${item.id}/outfits`, {
        method: 'POST',
        body: JSON.stringify({ style }),
      })
      setSuggestions(data.suggestions)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">AI のコーデ提案</h2>
      </div>
      <p className="muted">この服に合う服を、販売中の服から AI が選んで2つ提案します。</p>

      {user ? (
        <div className="outfit-controls">
          <div className="segmented" role="group" aria-label="好み">
            {STYLES.map(([key, label]) => (
              <button key={key} type="button" aria-pressed={style === key} disabled={loading} onClick={() => setStyle(key)}>
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn-ai" onClick={handleSuggest} disabled={loading}>
            {loading ? 'AI がコーデを考えています…' : suggestions ? 'もう一度提案してもらう' : 'コーデを提案してもらう'}
          </button>
        </div>
      ) : (
        <p className="muted">
          <Link to="/login" state={{ from: location.pathname }} className="text-link">ログイン</Link>
          すると、AI にコーデを提案してもらえます
        </p>
      )}

      {loading && <p className="muted generating">10秒ほどかかります</p>}
      {error && <p className="error">{error}</p>}

      {suggestions && (
        <div className="outfit-list">
          {suggestions.map((s, i) => {
            const total = [item, ...s.items].reduce((sum, g) => sum + g.price, 0)
            return (
              <div key={i} className="panel outfit-card">
                <div className="outfit-head">
                  <span className="ai-badge">提案 {i + 1}</span>
                  <strong>{s.title}</strong>
                </div>
                <div className="outfit-thumbs">
                  <figure>
                    <img src={item.image_url} alt="" />
                    <figcaption>この服</figcaption>
                  </figure>
                  {s.items.map((g) => (
                    <Link key={g.id} to={`/items/${g.id}`} className="outfit-thumb-link">
                      <figure>
                        <img src={g.image_url} alt="" />
                        <figcaption>
                          {g.title}
                          <br />¥{g.price.toLocaleString()}
                        </figcaption>
                      </figure>
                    </Link>
                  ))}
                </div>
                <p>{s.reason}</p>
                <div className="outfit-foot">
                  <span className="muted">この組み合わせで ¥{total.toLocaleString()}</span>
                  <button type="button" className="btn btn-ai-solid btn-small" onClick={() => onTryOn(s.items)}>
                    このコーデで試着する
                  </button>
                </div>
              </div>
            )
          })}
          <p className="fine-print">AI が選んだ提案です。サイズが合うかは、それぞれの服の「サイズ感」で確かめてください。</p>
        </div>
      )}
    </section>
  )
}