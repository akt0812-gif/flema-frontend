import { useEffect, useState, type KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { apiFetch } from '../api'
import ItemCard from '../ItemCard'
import { CATEGORY_LABELS, SIZE_LABELS, type Category, type Item } from '../types'

const SORTS = [
  ['', '新しい順'],
  ['price_asc', '安い順'],
  ['price_desc', '高い順'],
  ['likes', 'いいねが多い順'],
] as const

// URL に残す条件(?q=&category=&size=&min_price=&max_price=&on_sale=1&sort=)
const FILTER_KEYS = ['category', 'size', 'min_price', 'max_price', 'on_sale', 'sort'] as const

export default function ItemListPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const category = params.get('category') ?? ''
  const size = params.get('size') ?? ''
  const minPrice = params.get('min_price') ?? ''
  const maxPrice = params.get('max_price') ?? ''
  const onSale = params.get('on_sale') === '1'
  const sort = params.get('sort') ?? ''
  const queryString = params.toString()

  const [items, setItems] = useState<Item[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    apiFetch<Item[]>(`/items${queryString ? `?${queryString}` : ''}`)
      .then((data) => {
        if (!cancelled) {
          setItems(data)
          setError('')
        }
      })
      .catch((e: Error) => {
        if (!cancelled) {
          setItems([])
          setError(e.message)
        }
      })
    return () => {
      cancelled = true
    }
  }, [queryString])

  // 条件を1つ変える(空なら URL から消す)。履歴は増やさない
  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const hasFilter = FILTER_KEYS.some((k) => params.has(k))
  const clearFilters = () => {
    const next = new URLSearchParams(params)
    FILTER_KEYS.forEach((k) => next.delete(k))
    setParams(next, { replace: true })
  }

  return (
    <main className="container">
      <h1 className="page-title">{q ? `「${q}」の検索結果` : '新着の服'}</h1>

      <div className="filters" role="group" aria-label="絞り込みと並べ替え">
        <div className="segmented" role="group" aria-label="種類">
          {(['', 'tops', 'bottoms'] as const).map((c) => (
            <button key={c} type="button" aria-pressed={category === c} onClick={() => setParam('category', c)}>
              {c ? CATEGORY_LABELS[c as Category] : 'すべて'}
            </button>
          ))}
        </div>

        <select aria-label="サイズ" className="filter-select" value={size} onChange={(e) => setParam('size', e.target.value)}>
          <option value="">サイズ: すべて</option>
          {SIZE_LABELS.map((s) => (
            <option key={s} value={s}>
              サイズ: {s}
            </option>
          ))}
        </select>

        <div className="range filter-price">
          <PriceInput key={`min-${minPrice}`} label="下限" value={minPrice} onCommit={(v) => setParam('min_price', v)} />
          <span aria-hidden="true">〜</span>
          <PriceInput key={`max-${maxPrice}`} label="上限" value={maxPrice} onCommit={(v) => setParam('max_price', v)} />
        </div>

        <label className="filter-check">
          <input type="checkbox" checked={onSale} onChange={(e) => setParam('on_sale', e.target.checked ? '1' : '')} />
          販売中のみ
        </label>

        {hasFilter && (
          <button type="button" className="text-button" onClick={clearFilters}>
            条件をクリア
          </button>
        )}

        <select aria-label="並べ替え" className="filter-select filter-sort" value={sort} onChange={(e) => setParam('sort', e.target.value)}>
          {SORTS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="error">{error}</p>}
      {!items && !error && <p className="muted">読み込み中…</p>}
      {items && !error && items.length > 0 && <p className="muted result-count">{items.length}着</p>}
      {items && !error && items.length === 0 && (
        <div className="empty">
          <p>
            {q || hasFilter
              ? '条件に合う服は見つかりませんでした。言葉や条件を変えてみてください。'
              : 'まだ出品がありません。右上の「出品」から最初の1着を出品できます。'}
          </p>
        </div>
      )}
      <div className="grid">
        {items?.map((item) => (
          <ItemCard key={item.id} item={item} />
        ))}
      </div>
    </main>
  )
}

// 価格の入力欄。打っている途中では探さず、Enter かほかの場所を押したときに反映する
function PriceInput({ label, value, onCommit }: { label: string; value: string; onCommit: (v: string) => void }) {
  const [text, setText] = useState(value)

  const commit = () => {
    const t = text.trim()
    if (t !== value) onCommit(t)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') commit()
  }

  return (
    <input
      type="number"
      inputMode="numeric"
      min={0}
      step={100}
      placeholder={`¥ ${label}`}
      aria-label={`価格の${label}`}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={onKeyDown}
    />
  )
}