import { useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { storage } from '../firebase'
import { apiFetch } from '../api'
import { useAuth } from '../auth'
import { SIZE_LABELS, type Item } from '../types'

const MAX_IMAGE_BYTES = 5 * 1024 * 1024

const MEASURE_FIELDS = [
  ['length_cm', '着丈'],
  ['width_cm', '身幅'],
  ['shoulder_cm', '肩幅'],
  ['sleeve_cm', '袖丈'],
] as const
type MeasureKey = (typeof MEASURE_FIELDS)[number][0]

export default function SellPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [sizeLabel, setSizeLabel] = useState('')
  const [brand, setBrand] = useState('')
  const [showDetail, setShowDetail] = useState(false)
  const [measures, setMeasures] = useState<Record<MeasureKey, string>>({
    length_cm: '',
    width_cm: '',
    shoulder_cm: '',
    sleeve_cm: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null
    if (preview) URL.revokeObjectURL(preview)
    setFile(f)
    setPreview(f ? URL.createObjectURL(f) : '')
  }

  // 空なら null(未入力)、それ以外は整数にする
  const toCm = (v: string) => (v.trim() === '' ? null : Math.round(Number(v)))

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!user) return
    if (!file) return setError('商品の写真を選んでください')
    if (!file.type.startsWith('image/')) return setError('画像ファイルを選んでください')
    if (file.size >= MAX_IMAGE_BYTES) return setError('写真は5MB未満にしてください')
    if (!sizeLabel) return setError('サイズを選んでください')
    const priceNum = Number(price)
    if (!Number.isInteger(priceNum) || priceNum < 300 || priceNum > 9999999) {
      return setError('価格は300〜9,999,999円で入力してください')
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
          price: priceNum,
          size_label: sizeLabel,
          brand: brand.trim() || null,
          length_cm: toCm(measures.length_cm),
          width_cm: toCm(measures.width_cm),
          shoulder_cm: toCm(measures.shoulder_cm),
          sleeve_cm: toCm(measures.sleeve_cm),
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
        {showDetail && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {MEASURE_FIELDS.map(([key, label]) => (
              <label key={key}>
                {label}(cm)
                <input
                  type="number"
                  min={1}
                  max={300}
                  value={measures[key]}
                  onChange={(e) => setMeasures({ ...measures, [key]: e.target.value })}
                />
              </label>
            ))}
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