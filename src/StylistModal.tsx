import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiFetch } from './api'
import type { Item, StylistOutfit } from './types'

const BUDGETS: [number, string][] = [
  [0, '指定なし'],
  [5000, '5,000円'],
  [10000, '1万円'],
  [15000, '1万5千円'],
  [20000, '2万円'],
]

const GENDERS: [string, string][] = [
  ['', 'どちらでも'],
  ['mens', 'メンズ'],
  ['womens', 'レディース'],
]

const EXAMPLES = ['大学に着ていくきれいめな服', '冬のデートに着ていく服', '休日のゆったりしたカジュアル']

// 試着の画面で、どの服の商品ページを開くか(男女兼用でない服があれば、その服。モデルが服に合わせて選ばれるため)
function mainItem(items: Item[]) {
  return items.find((g) => g.gender !== 'unisex') ?? items[0]
}

// AI スタイリスト: 希望と予算を伝えると、販売中の服から AI が全身コーデを2つ組む(結果は保存しない)
export default function StylistModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const [request, setRequest] = useState('')
  const [budget, setBudget] = useState(10000)
  const [gender, setGender] = useState('')
  const [outfits, setOutfits] = useState<StylistOutfit[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Esc キーで閉じる(考えている間は閉じない)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [loading, onClose])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setOutfits(null)
    try {
      const data = await apiFetch<{ outfits: StylistOutfit[] }>('/ai-stylist', {
        method: 'POST',
        body: JSON.stringify({ request, budget, gender }),
      })
      setOutfits(data.outfits)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  // このコーデで試着: 1着の商品ページを開き、残りを「一緒に着る服」に選んだ状態で試着の画面を出す
  const tryOn = (o: StylistOutfit) => {
    const main = mainItem(o.items)
    const others = o.items.filter((g) => g.id !== main.id).map((g) => g.id)
    onClose()
    navigate(`/items/${main.id}?tryon=1&with=${others.join(',')}`)
  }

  return (
    <div
      className="modal-overlay"
      onClick={() => {
        if (!loading) onClose()
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="stylist-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2 id="stylist-title">AI にコーデを組んでもらう</h2>
          <button type="button" className="icon-button" onClick={onClose} disabled={loading} aria-label="閉じる">
            ×
          </button>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          ほしい服と予算を伝えると、販売中の服から AI が全身のコーデを2つ組みます。そのまま試着もできます。
        </p>

        <form className="stylist-form" onSubmit={handleSubmit}>
          <label className="field">
            どんな服がほしい？
            <input
              value={request}
              onChange={(e) => setRequest(e.target.value)}
              placeholder="例: 大学に着ていくきれいめな服"
              maxLength={200}
              disabled={loading}
            />
          </label>
          <div className="stylist-examples">
            {EXAMPLES.map((ex) => (
              <button key={ex} type="button" className="ai-ask-chip" onClick={() => setRequest(ex)} disabled={loading}>
                {ex}
              </button>
            ))}
          </div>
          <div className="field">
            <span>予算(コーデ全体で)</span>
            <div className="segmented stylist-segmented" role="group" aria-label="予算">
              {BUDGETS.map(([value, label]) => (
                <button key={value} type="button" aria-pressed={budget === value} disabled={loading} onClick={() => setBudget(value)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <span>メンズ・レディース</span>
            <div className="segmented" role="group" aria-label="メンズ・レディース">
              {GENDERS.map(([value, label]) => (
                <button key={value} type="button" aria-pressed={gender === value} disabled={loading} onClick={() => setGender(value)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          {error && <p className="error">{error}</p>}
          <button type="submit" className="btn btn-ai-solid btn-block" disabled={loading || !request.trim()}>
            {loading ? 'AI がコーデを組んでいます…(20秒ほど)' : outfits ? 'もう一度組んでもらう' : 'コーデを組んでもらう'}
          </button>
        </form>

        {outfits && (
          <div className="outfit-list">
            {outfits.map((o, i) => (
              <div key={i} className="panel outfit-card">
                <div className="outfit-head">
                  <span className="ai-badge">提案 {i + 1}</span>
                  <strong>{o.title}</strong>
                </div>
                <div className="outfit-thumbs">
                  {o.items.map((g) => (
                    <Link key={g.id} to={`/items/${g.id}`} className="outfit-thumb-link" onClick={onClose}>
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
                <p style={{ margin: 0 }}>{o.reason}</p>
                <div className="outfit-foot">
                  <strong className="stylist-total">合計 ¥{o.total.toLocaleString()}</strong>
                  <button type="button" className="btn btn-ai-solid btn-small" onClick={() => tryOn(o)}>
                    このコーデを試着する
                  </button>
                </div>
              </div>
            ))}
            <p className="fine-print">AI が選んだ提案です。サイズが合うかは、それぞれの服の「サイズ感」で確かめてください。</p>
          </div>
        )}
      </div>
    </div>
  )
}