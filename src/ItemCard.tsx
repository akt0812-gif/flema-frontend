import { Link } from 'react-router-dom'
import { findSub } from './catalog'
import { useLikes } from './likes'
import { CATEGORY_LABELS, type Item } from './types'

// 商品カード(写真の下に、分類といいねの数・商品名・値段とサイズ。売り切れなら写真の左上に SOLD)
export default function ItemCard({ item }: { item: Item }) {
  const { has } = useLikes()
  const liked = has(item.id)

  return (
    <Link to={`/items/${item.id}`} className="card">
      <div className="card-photo">
        <img src={item.image_url} alt={item.title} loading="lazy" />
        {item.status === 'sold' && <SoldCorner />}
                        {item.status === 'hidden' && <span className="hidden-tag">取り下げ中</span>}
        {item.status === 'pending' && <span className="hidden-tag">確認待ち</span>}
        {item.status === 'rejected' && <span className="hidden-tag is-rejected">却下</span>}
      </div>
      <div className="card-meta">
        <span className="card-kind">{findSub(item.subcategory)?.sub.label ?? CATEGORY_LABELS[item.category]}</span>
        {(item.like_count > 0 || liked) && (
          <span className={liked ? 'card-likes is-liked' : 'card-likes'} aria-label={`いいね ${item.like_count}件`}>
            <HeartIcon filled={liked} />
            {item.like_count}
          </span>
        )}
      </div>
      <div className="card-title">{item.title}</div>
      <div className="card-foot">
        <span className="card-price">¥{item.price.toLocaleString()}</span>
        <span className="card-size">{item.size_label}サイズ</span>
      </div>
    </Link>
  )
}

export function SoldCorner() {
  return (
    <span className="sold-corner" aria-label="売り切れ">
      <span>SOLD</span>
    </span>
  )
}

// ハートの形(filled = いいね済み)
export function HeartIcon({ filled = false }: { filled?: boolean }) {
  return (
    <svg className="heart" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
      <path
        d="M12 20.5s-7.6-4.7-9.7-9.3C.8 7.9 2.9 4 6.7 4c2.3 0 4 1.3 5.3 3.1C13.3 5.3 15 4 17.3 4c3.8 0 5.9 3.9 4.4 7.2-2.1 4.6-9.7 9.3-9.7 9.3z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  )
}