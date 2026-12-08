import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { storage } from '../firebase'
import { apiFetch } from '../api'
import { useAuth } from '../auth'
import { toJpegBase64, toJpegBlob } from '../images'
import { COLORS, CONDITIONS, GENDERS, GROUPS } from '../catalog'
import ColorDot from '../ColorDot'
import { SIZE_LABELS, type Item, type ListingDraft } from '../types'

const MAX_PHOTOS = 20
const PARALLEL = 3 // AI の下書きを同時に頼む数

type RowStatus = 'waiting' | 'drafting' | 'ready' | 'draft-error' | 'posting' | 'done' | 'failed'

type Row = {
  key: string
  file: File
  preview: string
  status: RowStatus
  message: string // エラーや結果のひとこと
  title: string
  description: string
  subcategory: string
  color: string
  gender: string
  brand: string
  price: string
  size: string
  condition: string
  showDescription: boolean
  item?: Item // 出品できた商品
}

// 写真をまとめて選び、AI の下書きを確かめてから、まとめて出品する画面(/sell/bulk)
export default function BulkSellPage() {
  const { user } = useAuth()
  const [rows, setRows] = useState<Row[]>([])
  const [bulkSize, setBulkSize] = useState('')
  const [bulkCondition, setBulkCondition] = useState('')
  const [posting, setPosting] = useState(false)
  const [error, setError] = useState('')
  // 画面を離れるときに片付けるため、いちばん新しい rows を覚えておく
  const rowsRef = useRef<Row[]>([])
  useEffect(() => {
    rowsRef.current = rows
  }, [rows])

  // 1行だけ書きかえる
  const update = (key: string, changes: Partial<Row>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...changes } : r)))

  // 画面を離れるときは、プレビュー用の URL を片付ける
  useEffect(() => () => rowsRef.current.forEach((r) => URL.revokeObjectURL(r.preview)), [])

  // 1枚の写真を AI に送って、下書きを行に入れる
  const draftRow = async (row: Row) => {
    try {
      const image = await toJpegBase64(row.file)
      const d = await apiFetch<ListingDraft>('/listing-assist', { method: 'POST', body: JSON.stringify({ image }) })
      const mid = Math.max(300, Math.round((d.market_low + d.market_high) / 2 / 100) * 100)
      update(row.key, {
        status: 'ready',
        message: '',
        title: d.title,
        description: d.description,
        subcategory: d.subcategory,
        color: d.color,
        gender: d.gender,
        brand: d.brand,
        price: String(mid),
      })
    } catch (e) {
      update(row.key, { status: 'draft-error', message: (e as Error).message })
    }
  }

  // 「待ち」の写真を、同時に PARALLEL 枚まで AI に下書きしてもらう
  useEffect(() => {
    const drafting = rows.filter((r) => r.status === 'drafting').length
    const next = rows.filter((r) => r.status === 'waiting').slice(0, PARALLEL - drafting)
    next.forEach((row) => {
      update(row.key, { status: 'drafting' })
      draftRow(row)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows])

  const handleFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith('image/'))
    e.target.value = '' // 同じ写真をもう一度選んでも反応するように
    const room = MAX_PHOTOS - rows.filter((r) => r.status !== 'done').length
    if (files.length > room) setError(`一度に出品できるのは ${MAX_PHOTOS} 着までです。多い分は外しました`)
    else setError('')
    const added: Row[] = files.slice(0, Math.max(0, room)).map((file) => ({
      key: crypto.randomUUID(),
      file,
      preview: URL.createObjectURL(file),
      status: 'waiting',
      message: '',
      title: '',
      description: '',
      subcategory: '',
      color: '',
      gender: '',
      brand: '',
      price: '',
      size: bulkSize,
      condition: bulkCondition,
      showDescription: false,
    }))
    setRows((prev) => [...prev, ...added])
  }

  const remove = (key: string) => {
    setRows((prev) => {
      const r = prev.find((x) => x.key === key)
      if (r) URL.revokeObjectURL(r.preview)
      return prev.filter((x) => x.key !== key)
    })
  }

  // 上の「まとめてサイズ」を変えたら、まだ出品していない服すべてに入れる
  const applyBulkSize = (size: string) => {
    setBulkSize(size)
    setRows((prev) => prev.map((r) => (r.status === 'done' ? r : { ...r, size })))
  }
    // 「まとめて状態」も同じように、まだ出品していない服すべてに入れる
  const applyBulkCondition = (condition: string) => {
    setBulkCondition(condition)
    setRows((prev) => prev.map((r) => (r.status === 'done' ? r : { ...r, condition })))
  }

  // 1着分の入力を確かめる(問題があればメッセージ)
  const checkRow = (r: Row) => {
    if (!r.title.trim()) return '商品名を入れてください'
    if (!r.description.trim()) return '説明を入れてください'
    if (!r.subcategory) return '分類を選んでください'
    if (!r.color) return '色を選んでください'
    if (!r.gender) return 'メンズ・レディースを選んでください'
    if (!r.size) return 'サイズを選んでください'
    if (!r.condition) return '状態を選んでください'
    const p = Number(r.price)
    if (!Number.isInteger(p) || p < 300 || p > 9999999) return '価格は300〜9,999,999円で入力してください'
    return ''
  }

  // まとめて出品する(1着ずつ順番に。AI のチェックで止められた服は、その行に理由を出す)
  const postAll = async () => {
    if (!user) return
    const targets = rows.filter((r) => r.status === 'ready' || r.status === 'failed')
    let bad = false
    for (const r of targets) {
      const msg = checkRow(r)
      if (msg) {
        update(r.key, { status: 'failed', message: msg })
        bad = true
      }
    }
    if (bad) {
      setError('入力が足りない服があります。赤い文字の服を直してください')
      return
    }
    setError('')
    setPosting(true)
    for (const r of targets) {
      update(r.key, { status: 'posting', message: '' })
      try {
        const jpeg = await toJpegBlob(r.file)
        const snapshot = await uploadBytes(ref(storage, `items/${user.uid}/${crypto.randomUUID()}.jpg`), jpeg, {
          contentType: 'image/jpeg',
        })
        const imageUrl = await getDownloadURL(snapshot.ref)
        const item = await apiFetch<Item>('/items', {
          method: 'POST',
          body: JSON.stringify({
            title: r.title.trim(),
            description: r.description.trim(),
            subcategory: r.subcategory,
            color: r.color,
            gender: r.gender,
            price: Number(r.price),
            size_label: r.size,
            condition: r.condition,
            brand: r.brand.trim() || null,
            image_url: imageUrl,
          }),
        })
        update(r.key, {
          status: 'done',
          item,
          message: item.status === 'pending' ? '確認待ちになりました(管理者の確認のあとで公開されます)' : '出品しました',
        })
      } catch (e) {
        update(r.key, { status: 'failed', message: (e as Error).message })
      }
    }
    setPosting(false)
  }

  const readyCount = rows.filter((r) => r.status === 'ready' || r.status === 'failed').length
  const draftingCount = rows.filter((r) => r.status === 'waiting' || r.status === 'drafting').length
  const doneCount = rows.filter((r) => r.status === 'done').length

  return (
    <main className="container">
      <div className="bulk-head">
        <div>
          <h1 className="page-title" style={{ margin: 0 }}>まとめて出品</h1>
          <p className="muted" style={{ margin: '6px 0 0' }}>
            写真を何枚か選ぶと、AI が1着ずつ商品名・説明・分類・色・値段を下書きします。確かめてから、まとめて出品できます。
          </p>
        </div>
        <Link to="/sell" className="text-link">1着ずつ出品する</Link>
      </div>

      <div className="bulk-toolbar">
        <label className="btn btn-ai-solid bulk-pick">
          写真を選ぶ(複数)
          <input type="file" accept="image/*" multiple hidden onChange={handleFiles} disabled={posting} />
        </label>
        <label className="bulk-size">
          まとめてサイズ
          <select value={bulkSize} onChange={(e) => applyBulkSize(e.target.value)} disabled={posting}>
            <option value="">選んでください</option>
            {SIZE_LABELS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
                <label className="bulk-size">
          まとめて状態
          <select value={bulkCondition} onChange={(e) => applyBulkCondition(e.target.value)} disabled={posting}>
            <option value="">選んでください</option>
            {CONDITIONS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        {rows.length > 0 && (
          <span className="muted bulk-count">
            {rows.length}着{draftingCount > 0 && `(AI が下書き中 ${draftingCount})`}
            {doneCount > 0 && ` / 出品済み ${doneCount}`}
          </span>
        )}
      </div>

      {error && <p className="error">{error}</p>}

      {rows.length === 0 ? (
        <p className="notice">服全体が写った、明るい写真がおすすめです。一度に {MAX_PHOTOS} 着まで選べます。</p>
      ) : (
        <div className="bulk-list">
          {rows.map((r) => (
            <BulkRow key={r.key} row={r} disabled={posting} onChange={(c) => update(r.key, c)} onRemove={() => remove(r.key)} onRetry={() => update(r.key, { status: 'waiting', message: '' })} />
          ))}
        </div>
      )}

      {rows.length > 0 && (
        <div className="bulk-foot">
            <p className="fine-print">
            AI の下書きは間違うこともあります。サイズと状態は、自分で確かめて選んでください。出品のときも AI がチェックします。
          </p>
          <button type="button" className="btn btn-primary" onClick={postAll} disabled={posting || readyCount === 0 || draftingCount > 0}>
            {posting ? '出品しています…' : draftingCount > 0 ? 'AI の下書きを待っています…' : `${readyCount}着をまとめて出品する`}
          </button>
        </div>
      )}
    </main>
  )
}

function BulkRow({
  row: r,
  disabled,
  onChange,
  onRemove,
  onRetry,
}: {
  row: Row
  disabled: boolean
  onChange: (c: Partial<Row>) => void
  onRemove: () => void
  onRetry: () => void
}) {
  const editable = (r.status === 'ready' || r.status === 'failed') && !disabled

  return (
    <div className={`bulk-row is-${r.status}`}>
      <img src={r.preview} alt="" className="bulk-photo" />
      <div className="bulk-body">
        {(r.status === 'waiting' || r.status === 'drafting') && <p className="muted generating">AI が下書きしています…</p>}

        {r.status === 'draft-error' && (
          <>
            <p className="error">{r.message}</p>
            <div className="bulk-row-actions">
              <button type="button" className="btn btn-small" onClick={onRetry}>
                もう一度下書きしてもらう
              </button>
              <button type="button" className="text-button" onClick={onRemove}>
                外す
              </button>
            </div>
          </>
        )}

        {r.status === 'done' && r.item && (
          <p className={r.item.status === 'pending' ? 'notice notice-warn' : 'notice'}>
            <Link to={`/items/${r.item.id}`} className="text-link">{r.item.title}</Link>:{r.message}
          </p>
        )}

        {(r.status === 'ready' || r.status === 'failed' || r.status === 'posting') && (
          <>
            <div className="bulk-line">
              <input className="bulk-title" value={r.title} onChange={(e) => onChange({ title: e.target.value })} maxLength={100} aria-label="商品名" disabled={!editable} />
              <label className="bulk-price">
                ¥
                <input type="number" min={300} max={9999999} step={100} value={r.price} onChange={(e) => onChange({ price: e.target.value })} aria-label="価格" disabled={!editable} />
              </label>
            </div>
            <div className="bulk-line">
              <select value={r.subcategory} onChange={(e) => onChange({ subcategory: e.target.value })} aria-label="分類" disabled={!editable}>
                <option value="">分類</option>
                {GROUPS.map((g) => (
                  <optgroup key={g.id} label={g.label}>
                    {g.subs.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <span className="bulk-color">
                <ColorDot color={r.color} size={18} />
                <select value={r.color} onChange={(e) => onChange({ color: e.target.value })} aria-label="色" disabled={!editable}>
                  <option value="">色</option>
                  {COLORS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </span>
              <select value={r.gender} onChange={(e) => onChange({ gender: e.target.value })} aria-label="メンズ・レディース" disabled={!editable}>
                <option value="">メンズ・レディース</option>
                {GENDERS.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
              <select value={r.size} onChange={(e) => onChange({ size: e.target.value })} aria-label="サイズ" disabled={!editable}>
                <option value="">サイズ</option>
                {SIZE_LABELS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select value={r.condition} onChange={(e) => onChange({ condition: e.target.value })} aria-label="状態" disabled={!editable}>
                <option value="">状態</option>
                {CONDITIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            {r.showDescription && (
              <textarea value={r.description} onChange={(e) => onChange({ description: e.target.value })} rows={5} maxLength={1000} aria-label="説明" disabled={!editable} />
            )}
            <div className="bulk-row-actions">
              <button type="button" className="text-button" onClick={() => onChange({ showDescription: !r.showDescription })}>
                {r.showDescription ? '説明を閉じる' : '説明を見る・直す'}
              </button>
              {editable && (
                <button type="button" className="text-button" onClick={onRemove}>
                  外す
                </button>
              )}
              {r.status === 'posting' && <span className="muted generating">出品しています…</span>}
            </div>
            {r.status === 'failed' && r.message && <p className="error">{r.message}</p>}
          </>
        )}
      </div>
    </div>
  )
}