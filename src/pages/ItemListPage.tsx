import { useEffect, useState, type KeyboardEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import AiAsk from '../AiAsk'
import AiSearch from '../AiSearch'
import { apiFetch } from '../api'
import { useAuth } from '../auth'
import { GROUPS, findGroup, findSub, groupOf } from '../catalog'
import ColorFilter from '../ColorFilter'
import ItemCard from '../ItemCard'
import PhotoSearchResults from '../PhotoSearchResults'
import { SparkleIcon } from '../SearchBar'
import { SIZE_LABELS, type Item, type PhotoSearch } from '../types'

const SORTS = [
  ['', '新しい順'],
  ['price_asc', '安い順'],
  ['price_desc', '高い順'],
  ['likes', 'いいねが多い順'],
] as const

// 一番上のタブ(男女兼用の服は、メンズでもレディースでも出る)
const GENDER_TABS = [
  ['', 'すべて'],
  ['mens', 'メンズ'],
  ['womens', 'レディース'],
] as const

// URL に残す条件(?q=&gender=&group=&sub=&color=&size=&min_price=&max_price=&on_sale=0&sort=)
// 「販売中のみ」は最初からオン。売り切れも見たい人だけ外す(そのときだけ URL に on_sale=0 がつく)
// 「条件をクリア」で消すのは、上の横並びの条件だけ(左の分類は残す)
const FILTER_KEYS = ['color', 'size', 'min_price', 'max_price', 'on_sale', 'sort'] as const

const SIDEBAR_KEY = 'flema.sidebar'

// トップページの棚に、1つの分類から出す服の数(横にスクロールして見られる)
const SHELF_SIZE = 12

// トップの帯の「試着後」の写真と同じコーデ(本番の商品の ID)。main の商品ページで、extras を一緒に着る服に選んで試着画面を開く
const HERO_OUTFIT = {
  main: '01M98EN39G55H4RBC2P6SSWWFR', // ZARA ブラック スエード調 ジップブルゾン
  extras: ['01M8RGAJHZA8YJ2YEE2JTJSMW8', '01M8RFKY6TP0E204F2W92751N5'], // ニット、セミワイドタックスラックス
}

// 左の分類を出しておくか(パソコンでは前回のまま。スマホでは最初は隠す)
function initialSidebarOpen() {
  if (window.matchMedia('(max-width: 760px)').matches) return false
  try {
    return localStorage.getItem(SIDEBAR_KEY) !== 'closed'
  } catch {
    return true
  }
}

export default function ItemListPage() {
  const [params, setParams] = useSearchParams()
    const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  // 写真で探した結果(ヘッダーのカメラから、ページの移動に持たせて渡される)
  const photoSearch = (location.state as { photoSearch?: PhotoSearch } | null)?.photoSearch
  const q = params.get('q') ?? ''
  const gender = params.get('gender') ?? ''
  const group = params.get('group') ?? ''
  const sub = params.get('sub') ?? ''
  const colors = (params.get('color') ?? '').split(',').filter(Boolean)
  const size = params.get('size') ?? ''
  const minPrice = params.get('min_price') ?? ''
  const maxPrice = params.get('max_price') ?? ''
  const onSale = params.get('on_sale') !== '0'
  const sort = params.get('sort') ?? ''
  const ai = params.get('ai') ?? '' // ヘッダーの「AI に聞く」で頼んだ言葉

  // 一覧を取るときは、AI の頼み(?ai=)は送らない
  const listParams = new URLSearchParams(params)
  listParams.delete('ai')
  listParams.delete('on_sale')
  if (onSale) listParams.set('on_sale', '1') // Go には「販売中だけ」のときに on_sale=1 を送る
  const queryString = listParams.toString()

  const [items, setItems] = useState<Item[] | null>(null)
  const [error, setError] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(initialSidebarOpen)
  const [openGroup, setOpenGroup] = useState('') // スマホで開いている大分類(パソコンはカーソルを合わせると開く)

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

  // 条件をまとめて変える(空なら URL から消す)。履歴は増やさない
  const setParamsWith = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
        setParams(next, { replace: true, state: location.state }) // 写真で探した結果は残す
  }
  const setParam = (key: string, value: string) => setParamsWith({ [key]: value })

  // 色は、押すたびに選ぶ・外すを切り替える(いくつでも選べる)
  const toggleColor = (id: string) => {
    const next = colors.includes(id) ? colors.filter((c) => c !== id) : [...colors, id]
    setParam('color', next.join(','))
  }

  const toggleSidebar = (open: boolean) => {
    setSidebarOpen(open)
    if (window.matchMedia('(max-width: 760px)').matches) return
    try {
      localStorage.setItem(SIDEBAR_KEY, open ? 'open' : 'closed')
    } catch {
      // 保存できなくても、画面の動きは変わらない
    }
  }

  // 分類を選ぶ(開いていた小分類の欄は閉じる。スマホでは引き出しも閉じる)
  const pickCategory = (groupId: string, subId: string) => {
    setParamsWith({ group: groupId, sub: subId })
    setOpenGroup('')
    ;(document.activeElement as HTMLElement | null)?.blur()
    if (window.matchMedia('(max-width: 760px)').matches) setSidebarOpen(false)
  }

  const hasFilter = FILTER_KEYS.some((k) => params.has(k))
  const clearFilters = () => setParamsWith(Object.fromEntries(FILTER_KEYS.map((k) => [k, ''])))

  // 名前で探して0件のとき、同じ言葉を AI に聞く(「黒いトップス」のような頼み方は AI のほうが得意)
  const askAiInstead = () => {
    const to = `/?ai=${encodeURIComponent(q)}`
    if (user) navigate(to)
    else navigate('/login', { state: { from: to } })
  }

  // AI の結果を閉じる(URL から ?ai= を消す)
  const closeAi = () => setParam('ai', '')
    // 写真で探した結果を閉じる(ページの移動に持たせた結果を消す)
  const closePhoto = () => navigate({ search: location.search }, { replace: true, state: null })

  const current = findSub(sub)
  const currentGroup = current?.group ?? findGroup(group)
  const title = q ? `「${q}」の検索結果` : (current?.sub.label ?? currentGroup?.label ?? '新着の服')

  // 何も絞り込んでいないトップページは、分類ごとの「棚」で見せる(メンズ・レディースのタブは効く)
  const shelfMode = !q && !currentGroup && !hasFilter
  const shelves = GROUPS.map((g) => {
    const all = (items ?? []).filter((it) => groupOf(it) === g.id)
    return { group: g, items: all.slice(0, SHELF_SIZE), total: all.length }
  }).filter((s) => s.total > 0) // 服が1着もない分類は出さない

  // トップの「AI 試着を体験する」の行き先: 帯の写真と同じコーデ(3着を選んだ状態で試着画面を開く)。
  // その服が売れた・一覧にないとき(手元の DB など)は、販売中のアウターでいちばん新しいもの(なければ販売中の服)を開く
  const heroOutfitOnSale = items?.some((it) => it.id === HERO_OUTFIT.main && it.status === 'on_sale')
  const demoItem =
    items?.find((it) => it.status === 'on_sale' && groupOf(it) === 'outer') ?? items?.find((it) => it.status === 'on_sale')
  const tryOnLink = heroOutfitOnSale
    ? `/items/${HERO_OUTFIT.main}?tryon=1&with=${HERO_OUTFIT.extras.join(',')}`
    : demoItem && `/items/${demoItem.id}?tryon=1`

  // 「もっと見る」: その分類の一覧に切りかえて、ページの上に戻る
  const showGroup = (groupId: string) => {
    pickCategory(groupId, '')
    window.scrollTo({ top: 0 })
  }

  return (
    <main className="container container-wide">
      <nav className="gender-tabs" aria-label="メンズ・レディース">
        {GENDER_TABS.map(([id, label]) => (
          <button key={id} type="button" aria-current={gender === id ? 'true' : undefined} onClick={() => setParam('gender', id)}>
            {label}
          </button>
        ))}
      </nav>
      {photoSearch && <PhotoSearchResults search={photoSearch} onClose={closePhoto} />}
      {ai && <AiSearch key={ai} query={ai} onClose={closeAi} />}

      <div className={sidebarOpen ? 'list-layout' : 'list-layout is-collapsed'}>
        {sidebarOpen && (
          <>
            {/* スマホでは上に重なるので、外側を押したら閉じる */}
            <div className="sidebar-backdrop" onClick={() => toggleSidebar(false)} aria-hidden="true" />
            <aside className="category-sidebar" aria-label="分類">
              <div className="sidebar-head">
                <span>分類から探す</span>
                <button type="button" className="sidebar-close" onClick={() => toggleSidebar(false)} aria-label="分類を隠す" title="分類を隠す">
                  <ChevronIcon dir="left" />
                </button>
              </div>
              <nav className="category-tree">
                <button type="button" className="tree-all" aria-current={!currentGroup ? 'true' : undefined} onClick={() => pickCategory('', '')}>
                  すべての服
                </button>
                {GROUPS.map((g) => {
                  const selected = currentGroup?.id === g.id
                  const isOpen = openGroup === g.id
                  return (
                    <div key={g.id} className={isOpen ? 'tree-group is-open' : 'tree-group'}>
                      {/* 押しても絞り込まない。パソコンはカーソルを合わせると、スマホは押すと、小分類の欄が開く */}
                      <button
                        type="button"
                        className="tree-group-button"
                        aria-current={selected ? 'true' : undefined}
                        aria-expanded={isOpen}
                        onClick={() => setOpenGroup(isOpen ? '' : g.id)}
                      >
                        <span className="tree-group-text">
                          {g.label}
                          {selected && current && <small className="tree-picked">{current.sub.label}</small>}
                        </span>
                        <ChevronIcon dir="right" />
                      </button>
                      <div className="tree-flyout">
                        <div className="tree-flyout-panel">
                          <button
                            type="button"
                            className="tree-flyout-all"
                            aria-current={selected && !current ? 'true' : undefined}
                            onClick={() => pickCategory(g.id, '')}
                          >
                            {g.label}すべて
                          </button>
                          {g.subs.length > 1 && (
                            <ul className="tree-subs">
                              {g.subs.map((s) => (
                                <li key={s.id}>
                                  <button type="button" aria-current={sub === s.id ? 'true' : undefined} onClick={() => pickCategory(g.id, s.id)}>
                                    {s.label}
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </nav>
            </aside>
          </>
        )}

        <div className="list-main">
          {shelfMode && !ai && !photoSearch && (
            <>
              <Hero tryOnLink={tryOnLink} />
              <AiAsk />
            </>
          )}
          <div className="list-head">
            {!sidebarOpen && (
              <button type="button" className="sidebar-open" onClick={() => toggleSidebar(true)}>
                <MenuIcon />
                分類
              </button>
            )}
            <div>
              {currentGroup && (
                <p className="breadcrumb">
                  <button type="button" className="text-button" onClick={() => pickCategory('', '')}>
                    すべての服
                  </button>
                  {current && (
                    <>
                      <span aria-hidden="true">›</span>
                      <button type="button" className="text-button" onClick={() => pickCategory(current.group.id, '')}>
                        {current.group.label}
                      </button>
                    </>
                  )}
                </p>
              )}
              {/* 棚のときは上の帯が見出しの代わり(読み上げ用には残す) */}
              <h1 className={shelfMode ? 'page-title visually-hidden' : 'page-title'}>{title}</h1>
            </div>
          </div>

          <div className="filters" role="group" aria-label="絞り込みと並べ替え">
            <ColorFilter selected={colors} onToggle={toggleColor} onClear={() => setParam('color', '')} />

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
              <input type="checkbox" checked={onSale} onChange={(e) => setParam('on_sale', e.target.checked ? '' : '0')} />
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
          {!shelfMode && items && !error && items.length > 0 && <p className="muted result-count">{items.length}着</p>}
          {items && !error && items.length === 0 && (
            <div className="empty">
              <p>
                {q || hasFilter || currentGroup || gender
                  ? '条件に合う服は見つかりませんでした。分類や条件を変えてみてください。'
                  : 'まだ出品がありません。右上の「出品」から最初の1着を出品できます。'}
              </p>
              {q && (
                <>
                  <p>「黒いトップス」のように色や種類を組み合わせた頼み方は、AI に聞くと探せます。</p>
                  <button type="button" className="btn btn-ai-solid empty-ai" onClick={askAiInstead}>
                    <SparkleIcon />「{q}」を AI に聞く
                  </button>
                </>
              )}
            </div>
          )}
          {shelfMode ? (
            <div className="shelves">
              {shelves.map(({ group: g, items: shelfItems, total }) => (
                <section key={g.id} className="shelf" aria-labelledby={`shelf-${g.id}`}>
                  <div className="shelf-head">
                    <h2 id={`shelf-${g.id}`}>{g.label}</h2>
                    <button type="button" className="shelf-more" onClick={() => showGroup(g.id)}>
                      もっと見る({total}着)
                    </button>
                  </div>
                  <div className="shelf-row">
                    {shelfItems.map((item) => (
                      <ItemCard key={item.id} item={item} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="grid">
              {items?.map((item) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  )
}

// トップページの一番上の帯(何のアプリかを、最初に開いた人に伝える)
// 右の2枚は、モデルの写真(前)と、出品中の服を AI で着せた画像(後)
function Hero({ tryOnLink }: { tryOnLink?: string }) {
  return (
    <section className="hero" aria-label="MIRRA について">
      <div className="hero-text">
        <h2 className="hero-title">似合うを、買う前に。</h2>
        <p className="hero-lead">自分の写真で AI 試着。あなたに似合う一着を。</p>
        {tryOnLink && (
          <Link to={tryOnLink} className="btn btn-primary hero-cta">
            AI 試着を体験する
          </Link>
        )}
      </div>
      <div className="hero-demo">
        <figure>
          <img src="/hero/before.jpg" alt="試着の前: 紺の T シャツとデニムのモデル" width={360} height={540} />
          <figcaption>BEFORE</figcaption>
        </figure>
        <span className="hero-arrow" aria-hidden="true">→</span>
        <figure>
          <img
            src="/hero/after.jpg"
            alt="AI で試着したあと: 黒のジャケット、生成りのニット、グレーのスラックス"
            width={360}
            height={540}
          />
          <figcaption>AFTER</figcaption>
        </figure>
      </div>
    </section>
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

function ChevronIcon({ dir }: { dir: 'left' | 'right' | 'down' }) {
  const d = { left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6', down: 'M6 9l6 6 6-6' }[dir]
  return (
    <svg className="chevron" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  )
}

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M4 7h16M4 12h16M4 17h10" />
    </svg>
  )
}