import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from './auth'
import { createRecognition, speechAvailable } from './speech'

const EXAMPLES = ['黒いスラックスに合う白っぽいトップス', '5000円以下のきれいめなシャツ', '冬に着られるあたたかい服']

// ヘッダーの検索バー。Enter は名前で探す、「AI に聞く」かマイクは AI が探す(結果はトップに出る)
export default function SearchBar() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? params.get('ai') ?? '')
  const [focused, setFocused] = useState(false)
  const [listening, setListening] = useState(false)
  const [micError, setMicError] = useState('')
  const recognitionRef = useRef<ReturnType<typeof createRecognition>>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const canSpeak = speechAvailable()

  // 画面を離れるときは、聞き取りを止める
  useEffect(() => () => recognitionRef.current?.stop(), [])

  // Enter: 今までどおり名前で探す
  const searchByName = (e: FormEvent) => {
    e.preventDefault()
    const t = q.trim()
    inputRef.current?.blur()
    navigate(t ? `/?q=${encodeURIComponent(t)}` : '/')
  }

  // AI に聞く: トップページに ?ai= をつけて移動する(ログインしていなければ、ログインのあとで戻ってくる)
  const askAI = (text: string) => {
    const t = text.trim()
    if (!t) {
      inputRef.current?.focus() // 空なら、入力欄の下に例を出す
      return
    }
    inputRef.current?.blur()
    const to = `/?ai=${encodeURIComponent(t)}`
    if (user) navigate(to)
    else navigate('/login', { state: { from: to } })
  }

  const handleExample = (ex: string) => {
    setQ(ex)
    askAI(ex)
  }

  // マイク: 話した言葉を入力欄に出し、話し終わったら AI に聞く
  const handleMic = () => {
    if (listening) {
      recognitionRef.current?.stop()
      return
    }
    const r = createRecognition()
    if (!r) return
    recognitionRef.current = r
    let spoken = ''
    r.onresult = (e) => {
      spoken = Array.from(e.results)
        .map((res) => res[0].transcript)
        .join('')
      setQ(spoken)
    }
    r.onerror = (e) => {
      if (e.error === 'not-allowed') setMicError('マイクが許可されていません。ブラウザの設定でマイクを許可してください')
      else if (e.error !== 'no-speech' && e.error !== 'aborted') setMicError('うまく聞き取れませんでした。もう一度お試しください')
    }
    r.onend = () => {
      setListening(false)
      if (spoken.trim()) askAI(spoken)
    }
    setMicError('')
    setQ('')
    setListening(true)
    r.start()
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') inputRef.current?.blur()
  }

  // バーの下に出す小さな欄: 聞き取り中 / マイクのエラー / 空で選んでいるときの例
  const panel = listening ? 'listening' : micError ? 'error' : focused && q.trim() === '' ? 'examples' : null

  return (
    <div className="search">
            <form className={listening ? 'search-bar is-listening' : 'search-bar'} role="search" onSubmit={searchByName}>
        {/* 左: AI で探す(ボタンとマイク) */}
        <button
          type="button"
          className="ask-ai-button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => askAI(q)}
          aria-label="AI に聞く"
          title="入力した説明で、AI に服を選んでもらう"
        >
          <SparkleIcon />
          <span className="ask-ai-label">AI に聞く</span>
        </button>
        {canSpeak && (
          <button
            type="button"
            className="search-icon-button mic"
            onClick={handleMic}
            aria-label={listening ? '聞き取りを止める' : '声で AI に聞く'}
            title={listening ? '聞き取りを止める' : '声で AI に聞く'}
          >
            <MicIcon />
          </button>
        )}

        {/* 仕切り: ここから右は、ふつうの検索 */}
        <span className="search-divider" aria-hidden="true" />

        <SearchIcon />
        <input
          ref={inputRef}
          type="search"
          aria-label="服を探す"
          placeholder={listening ? '聞いています。話してください' : '服の名前・ブランド、またはほしい服の説明'}
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setMicError('')
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={handleKeyDown}
        />
        <button type="submit" className="search-name-button" title="服の名前やブランドで探す">
          検索
        </button>
      </form>

      {panel && (
        <div className="search-panel" aria-live="polite">
          {panel === 'listening' && <p className="muted">話し終わると、AI が服を探します</p>}
          {panel === 'error' && <p className="error">{micError}</p>}
          {panel === 'examples' && (
            <>
              <p className="search-panel-title">
                <SparkleIcon />
                説明を書いて左の「AI に聞く」を押すと、AI が服を選びます
              </p>
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  className="search-example"
                  onMouseDown={(e) => e.preventDefault()} // 入力欄から外れて欄が閉じる前に押せるように
                  onClick={() => handleExample(ex)}
                >
                  {ex}
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  )
}

export function SparkleIcon() {
  return (
    <svg className="sparkle" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor">
      <path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z" />
      <path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
    </svg>
  )
}

function SearchIcon() {
  return (
    <svg className="search-glass" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </svg>
  )
}

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  )
}