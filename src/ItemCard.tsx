import { Link } from 'react-router-dom'
import type { Item } from './types'

// 商品カード(写真の左下に値段、売り切れなら左上に SOLD)
export default function ItemCard({ item }: { item: Item }) {
  return (
    <Link to={`/items/${item.id}`} className="card">
      <div className="card-photo">
        <img src={item.image_url} alt={item.title} loading="lazy" />
        {item.status === 'sold' && <SoldCorner />}
        <span className="price-tag">¥{item.price.toLocaleString()}</span>
      </div>
      <div className="card-title">{item.title}</div>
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