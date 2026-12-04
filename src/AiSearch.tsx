import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from './api'
import { useAuth } from './auth'
import ItemCard from './ItemCard'
import { SparkleIcon } from './SearchBar'
import type { AiSearchResult } from './types'

// トップに出す「AI が選んだ服」。ヘッダーの「AI に聞く」で ?ai= がつくと、ここで AI に聞く
// 頼みが変わるたびに作り直す(呼ぶ側で key={query} をつける)
export default function AiSearch({ query, onClose }: { query: string; onClose: () => void }) {
  const { user, checking } = useAuth()
  const [result, setResult] = useState<AiSearchResult | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user) return
    let cancelled = false
    apiFetch<AiSearchResult>('/ai-search', { method: 'POST', body: JSON.stringify({ query }) })
      .then((data) => {
        if (!cancelled) setResult(data)
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [query, user])

  const loading = !!user && !result && !error

  return (
    <section className="ai-results" aria-label="AI が選んだ服" aria-busy={loading}>
      <div className="ai-results-head">
        <SparkleIcon />
        <div className="ai-results-text">
          <p className="ai-results-query">「{query}」</p>
          <p className={error ? 'ai-results-message error' : 'ai-results-message'}>
            {checking
              ? '読み込み中…'
              : !user
                ? 'AI に服を探してもらうには、ログインしてください'
                : loading
                  ? 'AI が写真を見比べて探しています(10秒ほど)'
                  : error
                    ? error
                    : result?.message}
          </p>
        </div>
        <button type="button" className="text-button" onClick={onClose}>
          閉じる
        </button>
      </div>

      {!checking && !user && (
        <Link to="/login" state={{ from: `/?ai=${encodeURIComponent(query)}` }} className="btn btn-ai-solid ai-results-login">
          ログインして AI に聞く
        </Link>
      )}

      {/* 探している間は、結果が出る場所に仮のカードを出す */}
      {loading && (
        <div className="ai-results-row" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="ai-skeleton" />
          ))}
        </div>
      )}

      {result && result.picks.length > 0 && (
        <div className="ai-results-row">
          {result.picks.map((p) => (
            <div key={p.item.id} className="ai-pick">
              <ItemCard item={p.item} />
              <p className="ai-pick-reason">{p.reason}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}