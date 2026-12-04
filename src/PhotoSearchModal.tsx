import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiFetch } from './api'
import { toJpegBase64 } from './images'
import type { AiSearchResult, PhotoSearch, PhotoSearchMode } from './types'

const MODES: [PhotoSearchMode, string][] = [
  ['similar', '似ている服'],
  ['match', 'この服に合う服'],
]

// 写真を選んだあとに出る小窓。探し方を選んで AI に探してもらい、結果はトップに出す(写真は保存しない)
export default function PhotoSearchModal({ file, onClose }: { file: File; onClose: () => void }) {
  const navigate = useNavigate()
  const [preview] = useState(() => URL.createObjectURL(file))
  const [mode, setMode] = useState<PhotoSearchMode>('similar')
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // 閉じたら、プレビュー用の URL を片付ける
  useEffect(() => () => URL.revokeObjectURL(preview), [preview])

  // Esc で閉じる(探している間は閉じない)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [loading, onClose])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      let image: string
      let thumb: string
      try {
        image = await toJpegBase64(file)
        thumb = `data:image/jpeg;base64,${await toJpegBase64(file, 200)}` // 結果の欄に出す小さな写真
      } catch {
        throw new Error('この写真は読み込めませんでした。JPEG か PNG の写真を選んでください')
      }
      const result = await apiFetch<AiSearchResult>('/ai-search/photo', {
        method: 'POST',
        body: JSON.stringify({ image, mode, note }),
      })
      const photoSearch: PhotoSearch = { mode, thumb, result }
      navigate('/', { state: { photoSearch } })
      onClose()
    } catch (err) {
      setError((err as Error).message)
      setLoading(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={() => !loading && onClose()}>
      <div className="modal photo-search" role="dialog" aria-modal="true" aria-labelledby="photo-search-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2 id="photo-search-title">この写真で探す</h2>
          <button type="button" className="icon-button" onClick={onClose} disabled={loading} aria-label="閉じる">
            ×
          </button>
        </div>

        <form className="photo-search-body" onSubmit={handleSubmit}>
          <img src={preview} alt="選んだ写真" className="photo-search-preview" />
          <div className="photo-search-fields">
            <div className="field">
              <span>探すもの</span>
              <div className="segmented" role="group" aria-label="探すもの">
                {MODES.map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)} disabled={loading}>
                    {label}
                  </button>
                ))}
              </div>
              <span className="hint">
                {mode === 'similar' ? '街で見た服やお店の服と、形・色・雰囲気が近い服を探します' : '手持ちの服の写真から、一緒に着られる服を探します'}
              </span>
            </div>
            <label>
              一緒に頼むこと(任意)
              <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={100} placeholder="例: 黒で、5000円以下" disabled={loading} />
            </label>
            {error && <p className="error">{error}</p>}
            <button type="submit" className="btn btn-ai-solid btn-block" disabled={loading}>
              {loading ? 'AI が写真を見比べています…(10秒ほど)' : 'AI に探してもらう'}
            </button>
            <p className="fine-print">写真は探すためだけに使い、保存しません。</p>
          </div>
        </form>
      </div>
    </div>
  )
}