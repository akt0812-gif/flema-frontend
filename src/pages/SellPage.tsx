import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { storage } from '../firebase'
import { apiFetch } from '../api'
import { useAuth } from '../auth'
import { toJpegBase64, toJpegBlob } from '../images'
import { COLORS, CONDITIONS, GENDERS, GROUPS, findColor, findCondition, findGender, findSub, kindLabel } from '../catalog'
import ColorDot from '../ColorDot'
import { SIZE_LABELS, type Item, type ListingDraft } from '../types'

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
  const [subcategory, setSubcategory] = useState(editing?.subcategory ?? '')
  const [color, setColor] = useState(editing?.color ?? '')
    const [gender, setGender] = useState(editing?.gender ?? '')
  // 上に着る服(tops)か下にはく服(bottoms)かは、小分類から決まる(実寸の入力欄が変わる)
  const category = findSub(subcategory)?.group.category ?? ''
  const [price, setPrice] = useState(editing ? String(editing.price) : '')
  const [sizeLabel, setSizeLabel] = useState(editing?.size_label ?? '')
  const [condition, setCondition] = useState(editing?.condition ?? '')
  const [brand, setBrand] = useState(editing?.brand ?? '')
  const initialMeasures = editing ? measuresOf(editing) : EMPTY_MEASURES
  const [showDetail, setShowDetail] = useState(Object.values(initialMeasures).some((v) => v !== ''))
  const [measures, setMeasures] = useState<Record<MeasureKey, string>>(initialMeasures)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [draft, setDraft] = useState<ListingDraft | null>(null)
  const [drafting, setDrafting] = useState(false)
  const [draftError, setDraftError] = useState('')

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null
    if (preview) URL.revokeObjectURL(preview)
    setFile(f)
    setPreview(f ? URL.createObjectURL(f) : '')
    setDraft(null)
    setDraftError('')
  }

    // 写真を AI に見せて、下書きを作ってもらう(新しい写真はまだ保存しない)
  // 編集で写真を選び直していないときは、今出品している写真を使う
  const handleDraft = async () => {
    if (!file && !editing) return
    setDrafting(true)
    setDraftError('')
    setDraft(null)
    try {
      let body: { image?: string; image_url?: string }
      if (file) {
        try {
          body = { image: await toJpegBase64(file) }
        } catch {
          throw new Error('この写真は読み込めませんでした。JPEG か PNG の写真を選んでください')
        }
      } else {
        body = { image_url: editing?.image_url }
      }
      setDraft(await apiFetch<ListingDraft>('/listing-assist', { method: 'POST', body: JSON.stringify(body) }))
    } catch (e) {
      setDraftError((e as Error).message)
    } finally {
      setDrafting(false)
    }
  }

  // 下書きを入力欄に入れる(値段は目安の真ん中を100円単位で)
  const applyDraft = () => {
    if (!draft) return
    setTitle(draft.title)
    setDescription(draft.description)
    setSubcategory(draft.subcategory)
    setColor(draft.color)
        setGender(draft.gender)
    if (draft.brand) setBrand(draft.brand)
    if (!editing) {
      const mid = Math.round((draft.market_low + draft.market_high) / 2 / 100) * 100
      setPrice(String(Math.max(300, mid)))
    }
    setDraft(null)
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
    if (!category) return setError('服の分類を選んでください')
    if (!findColor(color)) return setError('服の色を選んでください')
          if (!findGender(gender)) return setError('メンズ・レディース・男女兼用のどれかを選んでください')
    if (!sizeLabel) return setError('サイズを選んでください')
    if (!findCondition(condition)) return setError('商品の状態を選んでください')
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
        // 写真を作り直してから置く(撮った場所などの情報を消し、大きさも縮める)
        let jpeg: Blob
        try {
          jpeg = await toJpegBlob(file)
        } catch {
          throw new Error('この写真は読み込めませんでした。JPEG か PNG の写真を選んでください')
        }
        const path = `items/${user.uid}/${crypto.randomUUID()}.jpg`
        const snapshot = await uploadBytes(ref(storage, path), jpeg, { contentType: 'image/jpeg' })
        imageUrl = await getDownloadURL(snapshot.ref)
      }

      // 2. 写真の URL と入力内容を Go に送る
      const item = await apiFetch<Item>(editing ? `/items/${editing.id}/edit` : '/items', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          subcategory,
          color,
          gender,
          price: priceNum,
          size_label: sizeLabel,
          condition,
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
            {!editing && (
        <p className="notice" style={{ marginBottom: 24 }}>
          何着もあるときは <Link to="/sell/bulk" className="text-link">まとめて出品</Link> が便利です。写真を選ぶだけで、AI が1着ずつ下書きします。
        </p>
      )}
      <form onSubmit={handleSubmit} className="form">
        <label>
          商品の写真
          <input type="file" accept="image/*" onChange={handleFileChange} />
          <span className="hint">
            {editing ? '写真を変えるときだけ選んでください(5MB未満)' : '服全体が写った、明るい写真がおすすめです(5MB未満)'}
          </span>
        </label>
        {(preview || editing) && <img src={preview || editing?.image_url} alt="商品の写真" className="preview" />}

        {(file || editing) && (
          <div className="field">
            <button type="button" className="btn btn-ai" style={{ justifySelf: 'start' }} onClick={handleDraft} disabled={drafting}>
              {drafting ? 'AI が写真を見ています…' : draft ? 'もう一度下書きしてもらう' : 'AI に下書きしてもらう'}
            </button>
             <span className="hint">
              写真から、商品名・説明・分類・色・メンズ/レディース・ブランド・値段の目安を AI が下書きします(10秒ほど)
              {editing && !file && '。今の写真を使います。値段は変わりません'}
            </span>
            {draftError && <p className="error">{draftError}</p>}
          </div>
        )}
        {draft && (
          <div className="panel draft">
            <span className="ai-badge">AI の下書き</span>
            <dl className="spec">
              <dt>商品名</dt>
              <dd>{draft.title}</dd>
              <dt>分類</dt>
               <dd>
                {findGender(draft.gender)?.label} / {kindLabel(draft)}
              </dd>
              <dt>色</dt>
              <dd className="color-value">
                <ColorDot color={draft.color} />
                {findColor(draft.color)?.label}
              </dd>
              <dt>ブランド</dt>
              <dd>{draft.brand || '(読み取れませんでした)'}</dd>
              <dt>値段の目安</dt>
              <dd>
                ¥{draft.market_low.toLocaleString()} 〜 ¥{draft.market_high.toLocaleString()}
                <br />
                <span className="muted">{draft.market_reason}</span>
              </dd>
            </dl>
            <p className="draft-description">{draft.description}</p>
            <button type="button" className="btn btn-ai-solid" style={{ justifySelf: 'start' }} onClick={applyDraft}>
              この内容を入力欄に入れる
            </button>
            <p className="fine-print">サイズ表記・実寸・服の状態は、写真では分からないので自分で確かめて入力してください。入れたあとも自由に直せます。</p>
          </div>
        )}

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
          <span>メンズ・レディース</span>
          <div className="segmented" role="group" aria-label="メンズ・レディース">
            {GENDERS.map((g) => (
              <button key={g.id} type="button" aria-pressed={gender === g.id} onClick={() => setGender(g.id)}>
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <label>
          分類
          <select value={subcategory} onChange={(e) => setSubcategory(e.target.value)} required>
            <option value="">選んでください</option>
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
        </label>

        <div className="field">
          <span>色{color && `: ${findColor(color)?.label}`}</span>
          <div className="color-picker" role="radiogroup" aria-label="色">
            {COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={color === c.id}
                aria-label={c.label}
                title={c.label}
                className="color-swatch"
                onClick={() => setColor(c.id)}
              >
                <ColorDot color={c.id} size={26} />
              </button>
            ))}
          </div>
          <span className="hint">いちばん広く使われている色を選んでください。柄物や3色以上は「マルチ・柄」</span>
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
          商品の状態
          <select value={condition} onChange={(e) => setCondition(e.target.value)} required>
            <option value="">選んでください</option>
            {CONDITIONS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <span className="hint">汚れや傷がある場合は、場所を説明に書いておくと安心です</span>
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
        {showDetail && !category && <p className="muted" style={{ margin: 0 }}>先に「分類」を選んでください</p>}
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
          {editing ? (loading ? '保存しています…(AI が内容を確かめています)' : '保存する') : loading ? '出品しています…(AI が内容を確かめています)' : '出品する'}
        </button>
      </form>
    </main>
  )
}