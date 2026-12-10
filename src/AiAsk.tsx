import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from './auth'
import { SparkleIcon } from './SearchBar'
import StylistModal from './StylistModal'

// 押すだけで AI に聞ける例(Demo Day で初めて触る人にも、何を頼めるかが伝わるように)
const EXAMPLES = ['きれいめな服', '冬のデート服', '5000円以下のアウター', '大学に着ていく服']

// トップページの帯の下に出す「AI で探す」の例。ヘッダーの「AI に聞く」と同じく、?ai= をつけてトップに移る
// (ログインしていなければ、ログインのあとで戻ってくる)
export default function AiAsk() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [stylistOpen, setStylistOpen] = useState(false)

  const ask = (text: string) => {
    const to = `/?ai=${encodeURIComponent(text)}`
    if (user) navigate(to)
    else navigate('/login', { state: { from: to } })
    window.scrollTo({ top: 0 })
  }

  // AI スタイリスト(全身のコーデを組んでもらう)。ログインしていなければ、ログインへ
  const openStylist = () => {
    if (user) setStylistOpen(true)
    else navigate('/login', { state: { from: '/' } })
  }

  return (
    <div className="ai-ask" role="group" aria-label="AI で探す例">
      <span className="ai-ask-label">
        <SparkleIcon />
        AI で探す
      </span>
      <button type="button" className="ai-ask-chip ai-ask-stylist" onClick={openStylist}>
        コーデを組んでもらう
      </button>
      {EXAMPLES.map((ex) => (
        <button key={ex} type="button" className="ai-ask-chip" onClick={() => ask(ex)}>
          {ex}
        </button>
      ))}
      {stylistOpen && <StylistModal onClose={() => setStylistOpen(false)} />}
    </div>
  )
}