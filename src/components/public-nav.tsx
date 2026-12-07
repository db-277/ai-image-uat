import { Link } from '@tanstack/react-router'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Brand } from './brand'

export function PublicNav() {
  const [open, setOpen] = useState(false)
  return (
    <header className="public-nav">
      <Brand />
      <nav className={`public-links ${open ? 'public-links-open' : ''}`}>
        <a href="/#lookbook" onClick={() => setOpen(false)}>Lookbook</a>
        <a href="/#engines" onClick={() => setOpen(false)}>Engines</a>
        <a href="/#demographics" onClick={() => setOpen(false)}>Custom Models</a>
        <a href="/#pricing" onClick={() => setOpen(false)}>Pricing</a>
        <Link to="/journal" onClick={() => setOpen(false)}>Journal</Link>
        <a href="/#faq" onClick={() => setOpen(false)}>FAQ</a>
        <Link to="/photoshoot" onClick={() => setOpen(false)}>Studio</Link>
        <Link to="/login" className="mobile-nav-login" onClick={() => setOpen(false)}>Log in</Link>
      </nav>
      <div className="nav-actions">
        <Link to="/login" className="nav-login">Log in</Link>
        <Link to="/signup" className="button button-dark button-small">
          Enter Studio <ArrowUpRight size={14} />
        </Link>
      </div>
      <button className="mobile-menu" onClick={() => setOpen(!open)} aria-label="Toggle navigation">
        {open ? <X size={18} /> : <Menu size={18} />}
      </button>
    </header>
  )
}
