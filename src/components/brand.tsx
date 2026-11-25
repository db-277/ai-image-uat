import { Link } from '@tanstack/react-router'

export function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link to="/" className={`brand-mark ${inverse ? 'brand-mark-inverse' : ''}`} aria-label="ATELIER home">
      <span className="brand-symbol">A<span>·</span></span>
      <span className="brand-word">ATELIER</span>
    </Link>
  )
}
