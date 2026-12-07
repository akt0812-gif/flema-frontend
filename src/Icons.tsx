// ヘッダーとロゴで使うアイコン(線だけの形。色は文字の色 currentColor に合わせる)

const line = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

// flema のマーク: ハンガー(タブのアイコン public/favicon.svg と同じ形)
export function LogoMark() {
  return (
    <svg className="logo-mark" viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--ink)" />
      <path
        d="M13.6 9.6a2.4 2.4 0 1 1 3.4 2.2c-.6.3-1 .9-1 1.6v.9M16 14.3 6.6 20.6c-.9.6-.5 2 .6 2h17.6c1.1 0 1.5-1.4.6-2L16 14.3"
        fill="none"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function BellIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" {...line}>
      <path d="M6 9.5a6 6 0 0 1 12 0c0 4.5 1.6 6.2 2.3 7H3.7c.7-.8 2.3-2.5 2.3-7z" />
      <path d="M10 19.5a2 2 0 0 0 4 0" />
    </svg>
  )
}

export function ChatIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" {...line}>
      <path d="M4 5.5h16v10.5H10l-4.5 3.5V16H4z" />
    </svg>
  )
}

export function CartIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" {...line}>
      <path d="M3 4h2.3l2.2 11h10.8l2-7.6H6.4" />
      <circle cx="9" cy="19" r="1.4" />
      <circle cx="17" cy="19" r="1.4" />
    </svg>
  )
}

export function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" {...line}>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M4.5 20c1.2-3.6 4.1-5.4 7.5-5.4s6.3 1.8 7.5 5.4" />
    </svg>
  )
}