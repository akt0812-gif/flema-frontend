import { useState, type ChangeEvent, type FormEvent } from 'react'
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

// 編集のときは、今の値を入力欄に入れておく
function measuresOf(item: Item): Record<MeasureKey, string> {
  return Object.fromEntries(ALL_KEYS.map((k) => [k, item[k] == null ? '' : String(item[k])])) as Record<MeasureKey, string>
}

// 出品と編集で同じ画面を使う(editing があれば編集)
export default function SellPage({ editing }: { editing?: Item }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [title, setTitle] = useState(editing?.title ?? '')
  const [description, setDescription] = useState(editing?.description ?? '')
  const [category, setCategory] = useState<Category | ''>(editing?.category ?? '')
  const [price, setPrice] = useState(editing ? String(editing.price) : '')
  const [sizeLabel, setSizeLabel] = useState(editing?.size_label ?? '')
  const [brand, setBrand] = useState(editing?.brand ?? '')
  const initialMeasures = editing ? measuresOf(editing) : EMPTY_MEASURES
  const [showDetail, setShowDetail] = useState(Object.values(initialMeasures).some((v) => v !== ''))
  const [measures, setMeasures] = useState<Record<MeasureKey, string>>(initialMeasures)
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
    // 編集のときは、写真を選び直したときだけ差し替える
    if (!file && !editing) return setError('商品の写真を選んでください')
    if (file && !file.type.startsWith('image/')) return setError('画像ファイルを選んでください')
    if (file && file.size >= MAX_IMAGE_BYTES) return setError('写真は5MB未満にしてください')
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
      // 1. 写真を Firebase Storage の items/{自分のID}/ に置く(編集で写真を変えないときは、今の写真のまま)
      let imageUrl = editing?.image_url ?? ''
      if (file) {
        const ext = file.name.includes('.') ? file.name.split('.').pop() : 'jpg'
        const path = `items/${user.uid}/${crypto.randomUUID()}.${ext}`
        const snapshot = await uploadBytes(ref(storage, path), file, { contentType: file.type })
        imageUrl = await getDownloadURL(snapshot.ref)
      }

      // 2. 写真の URL と入力内容を Go に送る
      const item = await apiFetch<Item>(editing ? `/items/${editing.id}/edit` : '/items', {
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
      setError((err as Error).message || (editing ? '保存に失敗しました' : '出品に失敗しました'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="container">
      <h1 className="page-title">{editing ? '出品した服を編集する' : '服を出品する'}</h1>
      <form onSubmit={handleSubmit} className="form">
        <label>
          商品の写真
          <input type="file" accept="image/*" onChange={handleFileChange} />
          <span className="hint">
            {editing ? '写真を変えるときだけ選んでください(5MB未満)' : '服全体が写った、明るい写真がおすすめです(5MB未満)'}
          </span>
        </label>
        {(preview || editing) && <img src={preview || editing?.image_url} alt="商品の写真" className="preview" />}

        <label>
          商品名
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="例: セミワイドタックスラックス" required />
        </label>
        <label>
          商品の説明
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
            maxLength={1000}
            placeholder="着た回数、汚れやほつれの有無、サイズ感など"
            required
          />
        </label>

        <div className="field">
          <span>服の種類</span>
          <div className="segmented" role="group" aria-label="服の種類">
            {(['tops', 'bottoms'] as const).map((c) => (
              <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)}>
                {CATEGORY_LABELS[c]}
              </button>
            ))}
          </div>
        </div>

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

        <div className="field">
          <span>実寸(任意)</span>
          <button type="button" className="btn btn-small" style={{ justifySelf: 'start' }} onClick={() => setShowDetail(!showDetail)}>
            {showDetail ? '実寸の入力を閉じる' : '実寸を入力する'}
          </button>
        </div>
        {showDetail && !category && <p className="muted" style={{ margin: 0 }}>先に「服の種類」を選んでください</p>}
        {showDetail && category === 'tops' && (
          <div className="measure-grid">{TOP_FIELDS.map(([key, label]) => measureInput(key, label))}</div>
        )}
        {showDetail && category === 'bottoms' && (
          <div className="measure-grid">
            <div className="field full">
              <span>ウエスト周り(cm)</span>
              <div className="range">
                <input
                  type="number"
                  min={1}
                  max={300}
                  aria-label="ウエスト周り(小さいほう)"
                  value={measures.waist_min_cm}
                  onChange={(e) => setMeasure('waist_min_cm', e.target.value)}
                  placeholder="70"
                />
                <span>〜</span>
                <input
                  type="number"
                  min={1}
                  max={300}
                  aria-label="ウエスト周り(大きいほう)"
                  value={measures.waist_max_cm}
                  onChange={(e) => setMeasure('waist_max_cm', e.target.value)}
                  placeholder="80"
                />
              </div>
              <span className="hint">ゴムやアジャスターで変わる場合は幅で。決まっている場合は左だけ入力してください</span>
            </div>
            {BOTTOM_FIELDS.map(([key, label]) => measureInput(key, label))}
            <p className="hint full" style={{ margin: 0 }}>ウエスト・ヒップ・もも・裾は、一周の長さです</p>
          </div>
        )}

        <label>
          価格(円)
          <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} min={300} max={9999999} placeholder="300〜9,999,999" required />
        </label>

        {error && <p className="error">{error}</p>}
        <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
          {editing ? (loading ? '保存しています…' : '保存する') : loading ? '出品しています…' : '出品する'}
        </button>
      </form>
    </main>
  )
}