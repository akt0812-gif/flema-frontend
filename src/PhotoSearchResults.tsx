import ItemCard from './ItemCard'
import { SparkleIcon } from './SearchBar'
import type { PhotoSearch } from './types'

// トップに出す「写真で探した結果」(言葉で探したときと同じ見た目。頼んだ言葉の代わりに写真を出す)
export default function PhotoSearchResults({ search, onClose }: { search: PhotoSearch; onClose: () => void }) {
  const { result } = search
  return (
    <section className="ai-results" aria-label="写真で AI が選んだ服">
      <div className="ai-results-head">
        <img src={search.thumb} alt="探すのに使った写真" className="ai-results-thumb" />
        <div className="ai-results-text">
          <p className="ai-results-query">
            <SparkleIcon />
            {search.mode === 'similar' ? '写真に似ている服' : '写真の服に合う服'}
          </p>
          <p className="ai-results-message">{result.message}</p>
        </div>
        <button type="button" className="text-button" onClick={onClose}>
          閉じる
        </button>
      </div>

      {result.picks.length > 0 && (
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