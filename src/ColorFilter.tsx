import { useEffect, useRef, useState } from 'react'
import { COLORS } from './catalog'
import ColorDot from './ColorDot'

// 一覧の「色」ボタン。押すと色の丸が並んだ小窓が出る(いくつでも選べる)
export default function ColorFilter({
  selected,
  onToggle,
  onClear,
}: {
  selected: string[]
  onToggle: (id: string) => void
  onClear: () => void
}) {
  const [open, setOpen] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)

  // 小窓の外を押すか Esc で閉じる
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const labels = selected.map((id) => COLORS.find((c) => c.id === id)?.label).filter(Boolean)

  return (
    <div className="color-filter" ref={boxRef}>
      <button
        type="button"
        className={selected.length > 0 ? 'filter-button is-active' : 'filter-button'}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {selected.length > 0 && (
          <span className="filter-button-dots">
            {selected.slice(0, 3).map((id) => (
              <ColorDot key={id} color={id} size={14} />
            ))}
          </span>
        )}
        {selected.length > 0 ? `色(${selected.length})` : '色: すべて'}
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="color-popover" role="group" aria-label="色">
          <div className="color-grid">
            {COLORS.map((c) => (
              <button key={c.id} type="button" className="color-option" aria-pressed={selected.includes(c.id)} onClick={() => onToggle(c.id)}>
                <span className="color-ring">
                  <ColorDot color={c.id} size={26} />
                </span>
                <span>{c.label}</span>
              </button>
            ))}
          </div>
          <div className="color-popover-foot">
            <span className="muted">{labels.length > 0 ? labels.join('、') : 'いくつでも選べます'}</span>
            {selected.length > 0 && (
              <button type="button" className="text-button" onClick={onClear}>
                色を外す
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}