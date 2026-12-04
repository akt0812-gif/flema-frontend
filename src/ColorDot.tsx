import { findColor } from './catalog'

// 色の見本の丸(マルチ・柄は虹色)
export default function ColorDot({ color, size = 16 }: { color: string; size?: number }) {
  const c = findColor(color)
  if (!c) return null
  const background =
    c.hex === 'multi' ? 'conic-gradient(#d93a3a, #f2cf3d, #3f8f4f, #3d7bd9, #8a5cc2, #d93a3a)' : c.hex
  return <span className="color-dot" style={{ width: size, height: size, background }} aria-hidden="true" />
}