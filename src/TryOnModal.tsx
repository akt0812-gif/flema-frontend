import { useEffect, useState, type ChangeEvent, type CSSProperties } from 'react'
import { apiFetch } from './api'
import type { Item } from './types'

type Source = 'male' | 'female' | 'self'

const MODELS = {
  male: { label: '男性モデル', src: '/models/model-male.png' },
  female: { label: '女性モデル', src: '/models/model-female.jpeg' },
} as const

const MAX_FILE_BYTES = 20 * 1024 * 1024

// 写真を長い辺 1280px までに縮めて JPEG にする(送る量を減らすため)
async function toJpegBase64(blob: Blob, maxSize = 1280): Promise<string> {
  const bitmap = await createImageBitmap(blob)
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('画像を読み込めませんでした')
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.9).split(',')[1]
}

const overlayStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 100,
  background: 'rgba(0, 0, 0, 0.7)',
  display: 'grid',
  placeItems: 'center',
  padding: 16,
}
const panelStyle: CSSProperties = {
  width: '100%',
  maxWidth: 720,
  maxHeight: '90vh',
  overflowY: 'auto',
  background: '#1b1b1b',
  borderRadius: 12,
  padding: 20,
  display: 'grid',
  gap: 14,
}
const imageBoxStyle: CSSProperties = {
  width: '100%',
  aspectRatio: '3 / 4',
  objectFit: 'contain',
  background: '#111',
  borderRadius: 8,
}
const activeTabStyle: CSSProperties = { background: '#f2f2f2', color: '#111', borderColor: '#f2f2f2' }

export default function TryOnModal({ item, onClose }: { item: Item; onClose: () => void }) {
  const [source, setSource] = useState<Source>('male')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState('')

  // 選んだ写真のプレビューは、変えたときと閉じたときに片付ける
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  // Esc キーで閉じる
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [loading, onClose])

  const personSrc = source === 'self' ? preview : MODELS[source].src
  const canStart = !loading && (source !== 'self' || (!!file && agreed))

  const changeSource = (next: Source) => {
    setSource(next)
    setResult('')
    setError('')
  }

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null
    setResult('')
    setError('')
    if (f && f.size > MAX_FILE_BYTES) {
      setError('写真は20MB以下にしてください')
      return
    }
    setFile(f)
    setPreview(f ? URL.createObjectURL(f) : '')
  }

  const handleStart = async () => {
    setLoading(true)
    setError('')
    setResult('')
    try {
      let blob: Blob
      if (source === 'self') {
        if (!file) throw new Error('写真を選んでください')
        blob = file
      } else {
        const res = await fetch(MODELS[source].src)
        if (!res.ok) throw new Error('モデルの写真を読み込めませんでした')
        blob = await res.blob()
      }

      let personImage: string
      try {
        personImage = await toJpegBase64(blob)
      } catch {
        throw new Error('この写真は読み込めませんでした。JPEG か PNG の写真を選んでください')
      }

      const data = await apiFetch<{ image: string; mime_type: string }>('/tryon', {
        method: 'POST',
        body: JSON.stringify({ item_id: item.id, person_image: personImage }),
      })
      setResult(`data:${data.mime_type};base64,${data.image}`)
    } catch (e) {
      setError((e as Error).message || '試着画像を作れませんでした')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      style={overlayStyle}
      onClick={() => {
        if (!loading) onClose()
      }}
    >
      <div role="dialog" aria-modal="true" aria-label="AI で試着する" style={panelStyle} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <h2 style={{ margin: 0, flex: 1 }}>AI で試着する</h2>
          <button type="button" onClick={onClose} disabled={loading} aria-label="閉じる">×</button>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          「{item.title}」を着たイメージを AI が作ります(15秒ほどかかります)
        </p>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(['male', 'female', 'self'] as const).map((s) => (
            <button
              key={s}
              type="button"
              disabled={loading}
              onClick={() => changeSource(s)}
              style={s === source ? activeTabStyle : undefined}
            >
              {s === 'self' ? '自分の写真' : MODELS[s].label}
            </button>
          ))}
        </div>

        {source === 'self' && (
          <div style={{ display: 'grid', gap: 8 }}>
            <label style={{ display: 'grid', gap: 4 }}>
              全身が写った写真を選んでください
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFile} disabled={loading} />
            </label>
            <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                disabled={loading}
                style={{ marginTop: 5 }}
              />
              <span>この写真は試着画像の作成だけに使い、保存しません。内容を確認し、同意します。</span>
            </label>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <figure style={{ margin: 0, display: 'grid', gap: 4 }}>
            {personSrc ? (
              <img src={personSrc} alt="試着する人" style={imageBoxStyle} />
            ) : (
              <div className="muted" style={{ ...imageBoxStyle, display: 'grid', placeItems: 'center' }}>
                写真を選んでください
              </div>
            )}
            <figcaption className="muted">試着する人</figcaption>
          </figure>
          <figure style={{ margin: 0, display: 'grid', gap: 4 }}>
            {result ? (
              <img src={result} alt="AI が作った試着イメージ" style={imageBoxStyle} />
            ) : (
              <div className="muted" style={{ ...imageBoxStyle, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
                {loading ? '生成中…' : 'ここに試着イメージが出ます'}
              </div>
            )}
            <figcaption className="muted">試着イメージ</figcaption>
          </figure>
        </div>

        {error && <p className="error">{error}</p>}
        <p className="muted" style={{ margin: 0, fontSize: '0.8rem' }}>
          AI が作ったイメージです。実際のサイズ感や色とは違うことがあります。
        </p>
        <button type="button" onClick={handleStart} disabled={!canStart} className="sell-button" style={{ border: 'none' }}>
          {loading ? '生成中…(15秒ほど)' : result ? 'もう一度作る' : '試着する'}
        </button>
      </div>
    </div>
  )
}