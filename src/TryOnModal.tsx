import { useEffect, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from './api'
import { useAuth } from './auth'
import { useCart } from './cart'
import { HeartIcon } from './ItemCard'
import { useLikes } from './likes'
import type { Item } from './types'

type Source = 'male' | 'female' | 'self'

const MODELS = {
  male: { label: '男性モデル', src: '/models/model-male.png' },
  female: { label: '女性モデル', src: '/models/model-female.jpeg' },
} as const

const MAX_FILE_BYTES = 20 * 1024 * 1024
const MAX_EXTRAS = 2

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

export default function TryOnModal({
  item,
  initialExtras = [],
  onClose,
}: {
  item: Item
  initialExtras?: Item[] // AI のコーデ提案から開いたときに、最初から選んでおく服
  onClose: () => void
}) {
  const { user } = useAuth()
  const { has, add } = useCart()
  const { has: isLiked } = useLikes()
  const [source, setSource] = useState<Source>('male')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [candidates, setCandidates] = useState<Item[] | null>(null)
  const [extras, setExtras] = useState<Item[]>(initialExtras)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState('')
  const [resultExtras, setResultExtras] = useState<Item[]>([])
  const [adding, setAdding] = useState(false)
  const [cartMessage, setCartMessage] = useState('')

  // 一緒に着られる服(販売中で、この服以外)を読む
  useEffect(() => {
    let cancelled = false
    apiFetch<Item[]>('/items')
      .then((data) => {
        if (!cancelled) setCandidates(data.filter((it) => it.status === 'on_sale' && it.id !== item.id))
      })
      .catch(() => {
        if (!cancelled) setCandidates([])
      })
    return () => {
      cancelled = true
    }
  }, [item.id])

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

  const resetResult = () => {
    setResult('')
    setResultExtras([])
    setError('')
    setCartMessage('')
  }

  const changeSource = (next: Source) => {
    setSource(next)
    resetResult()
  }

  // 一緒に着る服を選ぶ / 外す(2着まで、ボトムスは1着まで)
  const toggleExtra = (c: Item) => {
    resetResult()
    if (extras.some((e) => e.id === c.id)) {
      setExtras(extras.filter((e) => e.id !== c.id))
      return
    }
    if (extras.length >= MAX_EXTRAS) {
      setError('一緒に着る服は2着まで選べます')
      return
    }
    const hasBottoms = item.category === 'bottoms' || extras.some((e) => e.category === 'bottoms')
    if (c.category === 'bottoms' && hasBottoms) {
      setError('ボトムスは1着だけ選べます')
      return
    }
    setExtras([...extras, c])
  }

  const clearExtras = () => {
    setExtras([])
    resetResult()
  }

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null
    resetResult()
    if (f && f.size > MAX_FILE_BYTES) {
      setError('写真は20MB以下にしてください')
      return
    }
    setFile(f)
    setPreview(f ? URL.createObjectURL(f) : '')
  }

  const handleStart = async () => {
    setLoading(true)
    resetResult()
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
        body: JSON.stringify({ item_id: item.id, extra_item_ids: extras.map((e) => e.id), person_image: personImage }),
      })
      setResult(`data:${data.mime_type};base64,${data.image}`)
      setResultExtras(extras)
    } catch (e) {
      setError((e as Error).message || '試着イメージを作れませんでした')
    } finally {
      setLoading(false)
    }
  }

  // 結果の組み合わせのうち、カートに入れられる服(販売中・自分の出品でない・まだ入っていない)
  const outfit = [item, ...resultExtras]
  const total = outfit.reduce((sum, g) => sum + g.price, 0)
  const addable = outfit.filter((g) => g.status === 'on_sale' && g.seller_id !== user?.uid && !has(g.id))
  const allInCart = outfit.every((g) => g.seller_id === user?.uid || has(g.id))

  const handleAddOutfit = async () => {
    setAdding(true)
    setError('')
    try {
      const count = addable.length
      await add(addable.map((g) => g.id))
      setCartMessage(`${count}点をカートに入れました`)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setAdding(false)
    }
  }

  // いいねした服を先頭に(それ以外は新しい順のまま)
  const sortedCandidates = candidates
    ? [...candidates].sort((a, b) => Number(isLiked(b.id)) - Number(isLiked(a.id)))
    : null

  const names = [item, ...extras].map((g) => `「${g.title}」`).join('と')

  return (
    <div
      className="modal-overlay"
      onClick={() => {
        if (!loading) onClose()
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="tryon-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2 id="tryon-title">AI で試着する</h2>
          <button type="button" className="icon-button" onClick={onClose} disabled={loading} aria-label="閉じる">×</button>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          {extras.length > 0
            ? `${names}を組み合わせて着たイメージを AI が作ります。20〜30秒ほどかかります。`
            : `「${item.title}」を着たイメージを AI が作ります。15秒ほどかかります。`}
        </p>

        <div className="segmented" role="group" aria-label="試着する人">
          {(['male', 'female', 'self'] as const).map((s) => (
            <button key={s} type="button" aria-pressed={s === source} disabled={loading} onClick={() => changeSource(s)}>
              {s === 'self' ? '自分の写真' : MODELS[s].label}
            </button>
          ))}
        </div>

        {source === 'self' && (
          <div style={{ display: 'grid', gap: 10 }}>
            <label className="field">
              全身が写った写真
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFile} disabled={loading} />
            </label>
            <label className="consent">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} disabled={loading} />
              <span>この写真は試着イメージを作るためだけに使い、保存しません。内容を確認し、同意します。</span>
            </label>
          </div>
        )}

        <div className="field">
          <span>一緒に着る服(2着まで・任意。いいねした服が先頭)</span>
          {sortedCandidates === null ? (
            <span className="hint">読み込み中…</span>
          ) : sortedCandidates.length === 0 ? (
            <span className="hint">組み合わせられる服は、まだありません</span>
          ) : (
            <div className="picker" role="group" aria-label="一緒に着る服">
              <button type="button" className="pick" aria-pressed={extras.length === 0} disabled={loading} onClick={clearExtras}>
                <span className="pick-none">なし</span>
                <span className="pick-title">この服だけ</span>
              </button>
              {sortedCandidates.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="pick"
                  aria-pressed={extras.some((e) => e.id === c.id)}
                  disabled={loading}
                  onClick={() => toggleExtra(c)}
                  title={`${c.title} ¥${c.price.toLocaleString()}`}
                >
                  <img src={c.image_url} alt="" />
                  <span className="pick-title">
                    {isLiked(c.id) && (
                      <span className="pick-liked" aria-label="いいね済み">
                        <HeartIcon filled />{' '}
                      </span>
                    )}
                    {c.title}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="compare">
          <figure>
            {personSrc ? (
              <img src={personSrc} alt="試着する人" className="image-box" />
            ) : (
              <div className="image-box image-placeholder">写真を選んでください</div>
            )}
            <figcaption>試着する人</figcaption>
          </figure>
          <figure>
            {result ? (
              <img src={result} alt="AI が作った試着イメージ" className="image-box" />
            ) : (
              <div className={loading ? 'image-box image-placeholder generating' : 'image-box image-placeholder'}>
                {loading ? 'AI が着せています…' : 'ここに試着イメージが出ます'}
              </div>
            )}
            <figcaption>試着イメージ</figcaption>
          </figure>
        </div>

        {result && resultExtras.length > 0 && (
          <div className="combo">
            {outfit.map((g) => (
              <div key={g.id} className="combo-line">
                {g.id === item.id ? (
                  <span>{g.title}</span>
                ) : (
                  <Link to={`/items/${g.id}`} className="text-link" onClick={onClose}>
                    {g.title}
                  </Link>
                )}
                <span>¥{g.price.toLocaleString()}</span>
              </div>
            ))}
            <div className="combo-line combo-total">
              <span>この組み合わせで</span>
              <span>¥{total.toLocaleString()}</span>
            </div>
            {cartMessage || allInCart ? (
              <p style={{ margin: 0 }}>
                {cartMessage || 'この組み合わせは、すべてカートに入っています'}。
                <Link to="/cart" className="text-link" onClick={onClose}>カートを見る</Link>
              </p>
            ) : (
              addable.length > 0 && (
                <button type="button" className="btn btn-primary" onClick={handleAddOutfit} disabled={adding}>
                  {adding ? 'カートに入れています…' : 'この組み合わせをカートに入れる'}
                </button>
              )
            )}
          </div>
        )}

        {error && <p className="error">{error}</p>}
        <p className="fine-print">AI が作ったイメージです。実際のサイズ感や色とは違うことがあります。</p>
        <button type="button" className="btn btn-ai-solid btn-block" onClick={handleStart} disabled={!canStart}>
          {loading ? '試着イメージを作っています…' : result ? 'もう一度作る' : '試着する'}
        </button>
      </div>
    </div>
  )
}