import { useState, type ChangeEvent, type CSSProperties, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { storage } from '../firebase'
import { apiFetch } from '../api'
import { useAuth } from '../auth'
import { CATEGORY_LABELS, SIZE_LABELS, type Category, type Item } from '../types'

const MAX_IMAGE_BYTES = 5 * 1024 * 1024

const TOP_KEYS = ['length_cm', 'width_cm', 'shoulder_cm', 'sleeve_cm'] as const
const BOTTOM_KEYS = ['waist_min_cm', 'waist_max_cm', 'hip_cm', 'rise_cm', 'inseam_cm', 'thigh_cm', 'hem_cm'] as const
type MeasureKey = (typeof TOP_KEYS)[number] | (typeof BOTTOM_KEYS)[number]
const ALL_KEYS: MeasureKey[] = [...TOP_KEYS, ...BOTTOM_KEYS]
const EMPTY_MEASURES = Object.fromEntries(ALL_KEYS.map((k) => [k, ''])) as Record<MeasureKey, string>

const TOP_FIELDS: [MeasureKey, string][] = [
  ['length_cm', '着丈'],
  ['width_cm', '身幅(平置き)'],
  ['shoulder_cm', '肩幅'],
  ['sleeve_cm', '袖丈'],
]
const BOTTOM_FIELDS: [MeasureKey, string][] = [
  ['hip_cm', 'ヒップ周り'],
  ['rise_cm', '股上'],
  ['inseam_cm', '股下'],
  ['thigh_cm', 'もも周り'],
  ['hem_cm', '裾周り'],
]

const activeStyle: CSSProperties = { background: '#f2f2f2', color: '#111', borderColor: '#f2f2f2' }

export default function SellPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<Category | ''>('')
  const [price, setPrice] = useState('')
  const [sizeLabel, setSizeLabel] = useState('')
  const [brand, setBrand] = useState('')
  const [showDetail, setShowDetail] = useState(false)
  const [measures, setMeasures] = useState<Record<MeasureKey, string>>(EMPTY_MEASURES)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null
    if (preview) URL.revokeObjectURL(preview)
    setFile(f)
    setPreview(f ? URL.createObjectURL(f) : '')
  }

  const setMeasure = (key: MeasureKey, value: string) => setMeasures({ ...measures, [key]: value })

  const measureInput = (key: MeasureKey, label: string) => (
    <label key={key}>
      {label}(cm)
      <input type="number" min={1} max={300} value={measures[key]} onChange={(e) => setMeasure(key, e.target.value)} />
    </label>
  )

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!user) return
    if (!file) return setError('商品の写真を選んでください')
    if (!file.type.startsWith('image/')) return setError('画像ファイルを選んでください')
    if (file.size >= MAX_IMAGE_BYTES) return setError('写真は5MB未満にしてください')
    if (!category) return setError('服の種類を選んでください')
    if (!sizeLabel) return setError('サイズを選んでください')
    const priceNum = Number(price)
    if (!Number.isInteger(priceNum) || priceNum < 300 || priceNum > 9999999) {
      return setError('価格は300〜9,999,999円で入力してください')
    }

    // 選んだ種類の実寸だけを送る(空欄は null)
    const keys: readonly MeasureKey[] = category === 'tops' ? TOP_KEYS : BOTTOM_KEYS
    const cm: Record<string, number | null> = {}
    for (const k of ALL_KEYS) {
      const v = measures[k].trim()
      if (!keys.includes(k) || v === '') {
        cm[k] = null
        continue
      }
      const n = Math.round(Number(v))
      if (!Number.isFinite(n) || n < 1 || n > 300) return setError('実寸は1〜300cmで入力してください')
      cm[k] = n
    }
    const wMin = cm.waist_min_cm
    const wMax = cm.waist_max_cm
    if (wMin !== null && wMax !== null && wMax < wMin) {
      return setError('ウエストは「小さいほう〜大きいほう」の順に入力してください')
    }

    setLoading(true)
    try {
      // 1. 写真を Firebase Storage の items/{自分のID}/ に置く
      const ext = file.name.includes('.') ? file.name.split('.').pop() : 'jpg'
      const path = `items/${user.uid}/${crypto.randomUUID()}.${ext}`
      const snapshot = await uploadBytes(ref(storage, path), file, { contentType: file.type })
      const imageUrl = await getDownloadURL(snapshot.ref)

      // 2. 写真の URL と入力内容を Go に送る
      const item = await apiFetch<Item>('/items', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          category,
          price: priceNum,
          size_label: sizeLabel,
          brand: brand.trim() || null,
          ...cm,
          image_url: imageUrl,
        }),
      })
      navigate(`/items/${item.id}`)
    } catch (err) {
      setError((err as Error).message || '出品に失敗しました')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="container">
      <form onSubmit={handleSubmit} className="form">
        <h2 style={{ margin: 0 }}>商品を出品する</h2>

        <label>
          商品の写真(5MB未満)
          <input type="file" accept="image/*" onChange={handleFileChange} />
        </label>
        {preview && <img src={preview} alt="プレビュー" style={{ width: 200, borderRadius: 8 }} />}

        <label>
          商品名
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} required />
        </label>
        <label>
          商品の説明
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={5} maxLength={1000} required />
        </label>

        <div style={{ display: 'grid', gap: 4 }}>
          <span>服の種類</span>
          <div style={{ display: 'flex', gap: 8 }}>
            {(['tops', 'bottoms'] as const).map((c) => (
              <button key={c} type="button" onClick={() => setCategory(c)} style={category === c ? activeStyle : undefined}>
                {CATEGORY_LABELS[c]}
              </button>
            ))}
          </div>
        </div>

        <label>
          価格(円)
          <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} min={300} max={9999999} required />
        </label>
        <label>
          サイズ
          <select value={sizeLabel} onChange={(e) => setSizeLabel(e.target.value)} required>
            <option value="">選んでください</option>
            {SIZE_LABELS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          ブランド(任意)
          <input value={brand} onChange={(e) => setBrand(e.target.value)} maxLength={50} />
        </label>

        <button type="button" onClick={() => setShowDetail(!showDetail)} style={{ justifySelf: 'start' }}>
          {showDetail ? '実寸を閉じる' : '実寸を詳しく入力する(任意)'}
        </button>
        {showDetail && !category && <p className="muted" style={{ margin: 0 }}>先に「服の種類」を選んでください</p>}
        {showDetail && category === 'tops' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {TOP_FIELDS.map(([key, label]) => measureInput(key, label))}
          </div>
        )}
        {showDetail && category === 'bottoms' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div style={{ gridColumn: '1 / -1', display: 'grid', gap: 4 }}>
              <span>ウエスト周り(cm)</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="number"
                  min={1}
                  max={300}
                  value={measures.waist_min_cm}
                  onChange={(e) => setMeasure('waist_min_cm', e.target.value)}
                  placeholder="70"
                  style={{ flex: 1, minWidth: 0 }}
                />
                <span>〜</span>
                <input
                  type="number"
                  min={1}
                  max={300}
                  value={measures.waist_max_cm}
                  onChange={(e) => setMeasure('waist_max_cm', e.target.value)}
                  placeholder="80"
                  style={{ flex: 1, minWidth: 0 }}
                />
              </div>
              <span className="muted" style={{ fontSize: '0.8rem' }}>
                ゴムやアジャスターで変わる場合は幅で。決まっている場合は左だけ入力してください
              </span>
            </div>
            {BOTTOM_FIELDS.map(([key, label]) => measureInput(key, label))}
            <p className="muted" style={{ gridColumn: '1 / -1', margin: 0, fontSize: '0.8rem' }}>
              ウエスト・ヒップ・もも・裾は、一周の長さです
            </p>
          </div>
        )}

        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={loading} className="sell-button" style={{ border: 'none' }}>
          {loading ? '出品しています...' : '出品する'}
        </button>
      </form>
    </main>
  )
}