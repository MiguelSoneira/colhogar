import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Home, CalendarDays, ShoppingBasket, UtensilsCrossed, Wallet, Car, Clapperboard, Dumbbell, HeartPulse, Settings, Bell, MoreHorizontal, LogOut, Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useSession } from '../lib/session'
import { useList, api } from '../lib/api'
import { Avatar, Sheet, Button, Badge } from '../ui'
import { hace } from '../lib/format'
import './layout.css'

export const NAV: { to: string; label: string; icon: LucideIcon; end?: boolean; mobile?: boolean; color: string }[] = [
  { to: '/', label: 'Inicio', icon: Home, end: true, mobile: true , color: '#4f46e5' },
  { to: '/calendario', label: 'Calendario', icon: CalendarDays, mobile: true , color: '#6366f1' },
  { to: '/casa', label: 'Casa y compra', icon: ShoppingBasket, mobile: true , color: '#14b8a6' },
  { to: '/comidas', label: 'Comidas y menús', icon: UtensilsCrossed , color: '#f97316' },
  { to: '/dinero', label: 'Dinero', icon: Wallet , color: '#10b981' },
  { to: '/coche', label: 'Coche', icon: Car , color: '#0ea5e9' },
  { to: '/ocio', label: 'Ocio y recuerdos', icon: Clapperboard, mobile: true , color: '#ec4899' },
  { to: '/gimnasio', label: 'Gimnasio', icon: Dumbbell , color: '#ef4444' },
  { to: '/salud', label: 'Alimentación y cuerpo', icon: HeartPulse , color: '#8b5cf6' },
  { to: '/ajustes', label: 'Ajustes', icon: Settings , color: '#64748b' },
]

function Notifications({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useSession()
  const nav = useNavigate()
  const { data } = useList('notifications', { order: [['created_at', 'desc']], limit: 60 })
  const mine = data.filter((n) => !n.to_user || n.to_user === s.uid)
  async function readAll() {
    const unread = mine.filter((n) => !n.read_at)
    for (const n of unread) await api.update('notifications', n.id, { read_at: new Date().toISOString() })
  }
  return (
    <Sheet open={open} onClose={onClose} title="Avisos" footer={mine.some((n) => !n.read_at) ? <Button onClick={readAll}>Marcar todo como leído</Button> : undefined}>
      {mine.length === 0 && <p className="muted">No hay avisos.</p>}
      <div className="list">
        {mine.map((n) => (
          <div key={n.id} className="list-item clickable" onClick={async () => {
            if (!n.read_at) await api.update('notifications', n.id, { read_at: new Date().toISOString() })
            if (n.link) { nav(n.link); onClose() }
          }}>
            <Avatar id={n.from_user} size={34} />
            <div className="grow">
              <div style={{ fontWeight: n.read_at ? 500 : 700 }}>{n.title}</div>
              {n.body && <div className="small muted">{n.body}</div>}
              <div className="tiny faint">{hace(n.created_at)}</div>
            </div>
            {!n.read_at && <Badge tone="primary">nuevo</Badge>}
          </div>
        ))}
      </div>
    </Sheet>
  )
}

/** Aviso emergente cuando llega algo nuevo de la otra persona */
function LivePopup() {
  const s = useSession()
  const nav = useNavigate()
  const { data } = useList('notifications', { order: [['created_at', 'desc']], limit: 5 })
  const [seen, setSeen] = useState<string | null>(null)
  const [show, setShow] = useState<string | null>(null)
  const latest = data.find((n) => n.to_user === s.uid && !n.read_at)
  useEffect(() => {
    if (!latest) return
    if (seen === null) { setSeen(latest.id); return } // al abrir, no saltar con lo antiguo
    if (latest.id !== seen) { setSeen(latest.id); setShow(latest.id); setTimeout(() => setShow(null), 9000) }
  }, [latest, seen])
  const n = data.find((x) => x.id === show)
  if (!n) return null
  return (
    <div className="live-pop" onClick={() => { setShow(null); if (n.link) nav(n.link) }}>
      <Avatar id={n.from_user} size={38} />
      <div className="grow"><div className="strong">{n.title}</div><div className="tiny faint">Toca para verlo</div></div>
    </div>
  )
}

export function Layout({ children }: { children: ReactNode }) {
  const s = useSession()
  const loc = useLocation()
  const [bell, setBell] = useState(false)
  const [more, setMore] = useState(false)
  const { data: notifs } = useList('notifications', { where: [['read_at', 'is', null]] })
  const unread = notifs.filter((n) => !n.to_user || n.to_user === s.uid).length
  useEffect(() => { setMore(false); window.scrollTo(0, 0) }, [loc.pathname])
  const sec = NAV.filter((n) => n.to !== '/').find((n) => loc.pathname.startsWith(n.to))?.color ?? NAV[0].color
  const tint = (c: string) => ({ '--c': c } as CSSProperties)

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">⌂</span><div><div className="brand-name">ColHogar</div><div className="tiny faint">{s.household?.name}</div></div></div>
        <nav className="side-nav">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} style={tint(n.color)} className={({ isActive }) => (isActive ? 'on' : '')}>
              <span className="nav-ico"><n.icon size={17} /></span><span>{n.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <button className="bell-btn" onClick={() => setBell(true)}><Bell size={18} /> Avisos {unread > 0 && <span className="count">{unread}</span>}</button>
          <div className="me-row">
            <Avatar id={s.uid} size={32} />
            <div className="grow"><div className="strong small">{s.me?.display_name}</div><div className="tiny faint">{s.partner ? <>con {s.partner.display_name}</> : 'Esperando a tu pareja'}</div></div>
            {s.mode === 'demo' && <button className="btn ghost icon-btn sm" title="Cambiar de persona (demo)" onClick={s.switchDemoUser}><Users size={15} /></button>}
          </div>
        </div>
      </aside>

      <header className="topbar only-mobile">
        <div className="brand"><span className="brand-mark">⌂</span><span className="brand-name">ColHogar</span></div>
        <div className="row">
          {s.mode === 'demo' && <button className="btn ghost icon-btn" onClick={s.switchDemoUser} title="Cambiar de persona (demo)"><Avatar id={s.uid} size={26} /></button>}
          <button className="btn ghost icon-btn bell-m" onClick={() => setBell(true)}><Bell size={20} />{unread > 0 && <span className="count">{unread}</span>}</button>
        </div>
      </header>

      {s.mode === 'demo' && <div className="demo-bar">Modo demo · estás como <b>{s.me?.display_name}</b> · <button onClick={s.switchDemoUser}>cambiar a {s.partner?.display_name}</button></div>}

      <main className="main" style={{ '--sec': sec } as CSSProperties}>{children}</main>

      <nav className="bottom-nav only-mobile">
        {NAV.filter((n) => n.mobile).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} style={tint(n.color)} className={({ isActive }) => (isActive ? 'on' : '')}><n.icon size={22} /><span>{n.label.split(' ')[0]}</span></NavLink>
        ))}
        <button className={more ? 'on' : ''} onClick={() => setMore(true)}><MoreHorizontal size={22} /><span>Más</span></button>
      </nav>

      <Sheet open={more} onClose={() => setMore(false)} title="Todo">
        <div className="more-grid">
          {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.end} style={tint(n.color)} className="more-item"><span className="nav-ico lg"><n.icon size={22} /></span><span>{n.label}</span></NavLink>)}
          <button className="more-item" onClick={s.signOut}><LogOut size={24} /><span>Salir</span></button>
        </div>
      </Sheet>
      <Notifications open={bell} onClose={() => setBell(false)} />
      <LivePopup />
    </div>
  )
}
