// Kit de interfaz de ColHogar. Los módulos usan SOLO estas piezas para que todo se vea igual.
import { createContext, useCallback, useContext, useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { NavLink } from 'react-router-dom'
import { X, Star, Inbox, Check, AlertTriangle } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useSession } from '../lib/session'
import './ui.css'

/* ───────── Página ───────── */
export function Page({ title, subtitle, actions, children, tabs }: {
  title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; tabs?: { to: string; label: string; icon?: LucideIcon; end?: boolean }[]
}) {
  return (
    <div className="page">
      <div className="page-head">
        <div><h1>{title}</h1>{subtitle && <div className="sub">{subtitle}</div>}</div>
        {actions && <div className="page-actions">{actions}</div>}
      </div>
      {tabs && <NavTabs tabs={tabs} />}
      {children}
    </div>
  )
}

export function NavTabs({ tabs }: { tabs: { to: string; label: string; icon?: LucideIcon; end?: boolean }[] }) {
  return (
    <nav className="tabs">
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => (isActive ? 'on' : '')}>
          {t.icon && <t.icon size={16} />}{t.label}
        </NavLink>
      ))}
    </nav>
  )
}

export function Tabs<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: LucideIcon }[] }) {
  return (
    <div className="tabs">
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.icon && <o.icon size={16} />}{o.label}
        </button>
      ))}
    </div>
  )
}

/* ───────── Tarjeta ───────── */
export function Card({ title, icon: Icon, action, children, className = '', onClick, style }: {
  title?: ReactNode; icon?: LucideIcon; action?: ReactNode; children?: ReactNode; className?: string; onClick?: () => void; style?: React.CSSProperties
}) {
  return (
    <div className={`card ${onClick ? 'clickable' : ''} ${className}`} onClick={onClick} style={style}>
      {(title || action) && <div className="card-head"><h3>{Icon && <Icon size={18} />}{title}</h3>{action}</div>}
      {children}
    </div>
  )
}

/* ───────── Botones ───────── */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger' | 'accent'; size?: 'sm' | 'md' | 'lg'; icon?: LucideIcon; block?: boolean; loading?: boolean
}
export function Button({ variant = 'secondary', size = 'md', icon: Icon, block, loading, children, className = '', ...rest }: BtnProps) {
  return (
    <button className={`btn ${variant} ${size !== 'md' ? size : ''} ${block ? 'block' : ''} ${className}`} disabled={loading || rest.disabled} {...rest}>
      {loading ? <span className="spinner" style={{ width: 16, height: 16 }} /> : Icon && <Icon size={size === 'sm' ? 15 : 17} />}
      {children}
    </button>
  )
}
export function IconButton({ icon: Icon, label, variant = 'ghost', size = 'md', ...rest }: Omit<BtnProps, 'children' | 'icon'> & { icon: LucideIcon; label: string }) {
  return (
    <button className={`btn ${variant} icon-btn ${size === 'sm' ? 'sm' : ''}`} title={label} aria-label={label} {...rest}>
      <Icon size={size === 'sm' ? 15 : 18} />
    </button>
  )
}
export function Fab({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return <button className="fab" onClick={onClick} title={label} aria-label={label}><Icon size={26} /></button>
}

/* ───────── Formularios ───────── */
export function Field({ label, hint, children, full }: { label?: ReactNode; hint?: ReactNode; children: ReactNode; full?: boolean }) {
  return <label className={`field ${full ? 'full' : ''}`}>{label && <span className="lbl">{label}</span>}{children}{hint && <span className="hint">{hint}</span>}</label>
}
export function Input({ icon: Icon, ...p }: InputHTMLAttributes<HTMLInputElement> & { icon?: LucideIcon }) {
  if (Icon) return <div className="input-group"><Icon size={17} /><input className="input" {...p} /></div>
  return <input className="input" {...p} />
}
export function Textarea(p: TextareaHTMLAttributes<HTMLTextAreaElement>) { return <textarea className="textarea" {...p} /> }
export function Select({ options, placeholder, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[]; placeholder?: string }) {
  return (
    <select className="select" {...p}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}
export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: ReactNode }) {
  return (
    <span className="row" style={{ cursor: 'pointer' }} onClick={() => onChange(!on)}>
      <button type="button" className={`switch ${on ? 'on' : ''}`} aria-pressed={on} />
      {label && <span>{label}</span>}
    </span>
  )
}
export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; icon?: LucideIcon }[] }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button type="button" key={o.value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.icon && <o.icon size={15} />}{o.label}
        </button>
      ))}
    </div>
  )
}
export function Chip({ on, onClick, children, color }: { on?: boolean; onClick?: () => void; children: ReactNode; color?: string }) {
  return <button type="button" className={`chip ${on ? 'on' : ''}`} onClick={onClick} style={on && color ? { background: color, borderColor: color, color: '#fff' } : undefined}>{children}</button>
}

/** Selector de persona: yo / mi pareja / (opcional) los dos = null */
export function PersonPicker({ value, onChange, allowBoth = true, bothLabel = 'Los dos' }: { value: string | null; onChange: (v: string | null) => void; allowBoth?: boolean; bothLabel?: string }) {
  const s = useSession()
  const opts = [...(s.me ? [s.me] : []), ...(s.partner ? [s.partner] : [])]
  return (
    <div className="row-wrap">
      {opts.map((p) => <Chip key={p.id} on={value === p.id} color={p.color} onClick={() => onChange(p.id)}>{p.avatar_emoji} {p.display_name}</Chip>)}
      {allowBoth && <Chip on={value === null} onClick={() => onChange(null)}>💞 {bothLabel}</Chip>}
    </div>
  )
}

/* ───────── Piezas de información ───────── */
export function Badge({ children, color, tone }: { children: ReactNode; color?: string; tone?: 'ok' | 'warn' | 'bad' | 'info' | 'primary' }) {
  const toneColor = tone === 'ok' ? 'var(--success)' : tone === 'warn' ? 'var(--warning)' : tone === 'bad' ? 'var(--danger)' : tone === 'info' ? 'var(--info)' : tone === 'primary' ? 'var(--primary)' : color
  const style = toneColor ? { background: `color-mix(in srgb, ${toneColor} 14%, transparent)`, color: toneColor } : undefined
  return <span className="badge" style={style}>{children}</span>
}
export function Dot({ color, size = 8 }: { color: string; size?: number }) {
  return <span style={{ width: size, height: size, borderRadius: '50%', background: color, display: 'inline-block', flexShrink: 0 }} />
}
export function Avatar({ id, size = 28 }: { id: string | null | undefined; size?: number }) {
  const s = useSession()
  const p = s.person(id)
  if (!id) return <span className="avatar" style={{ width: size, height: size, background: 'linear-gradient(135deg,#2563eb,#db2777)', fontSize: size * 0.48 }}>💞</span>
  return <span className="avatar" title={p?.display_name} style={{ width: size, height: size, background: p?.color ?? '#94a3b8', fontSize: size * 0.5 }}>{p?.avatar_emoji || p?.display_name?.[0] || '?'}</span>
}
export function Stat({ label, value, sub, icon: Icon, color }: { label: ReactNode; value: ReactNode; sub?: ReactNode; icon?: LucideIcon; color?: string }) {
  return (
    <div className="stat">
      <span className="lbl">{Icon && <Icon size={14} style={{ color: color ?? 'var(--primary)' }} />}{label}</span>
      <span className="val" style={color ? { color } : undefined}>{value}</span>
      {sub && <span className="sub">{sub}</span>}
    </div>
  )
}
export function Progress({ value, max = 100, color }: { value: number; max?: number; color?: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  return <div className="progress"><div style={{ width: `${pct}%`, background: color }} /></div>
}
export function IconTile({ icon: Icon, color, size = 40 }: { icon: LucideIcon; color?: string; size?: number }) {
  return <span className="icon-tile" style={{ width: size, height: size, ...(color ? { background: `color-mix(in srgb, ${color} 16%, transparent)`, color } : {}) }}><Icon size={size * 0.48} /></span>
}
export function Empty({ icon: Icon = Inbox, title, text, action }: { icon?: LucideIcon; title: string; text?: ReactNode; action?: ReactNode }) {
  return <div className="empty"><div className="ico"><Icon size={26} /></div><h3>{title}</h3>{text && <p className="small">{text}</p>}{action}</div>
}
export function Loading() { return <div className="loading"><span className="spinner" /></div> }
export function Stars({ value, onChange, max = 5, size = 18 }: { value: number | null; onChange?: (v: number) => void; max?: number; size?: number }) {
  return (
    <span className="stars">
      {Array.from({ length: max }, (_, i) => (
        <button type="button" key={i} className={(value ?? 0) > i ? 'on' : ''} onClick={() => onChange?.(i + 1)} disabled={!onChange} style={{ cursor: onChange ? 'pointer' : 'default' }}>
          <Star size={size} fill="currentColor" />
        </button>
      ))}
    </span>
  )
}

/* ───────── Panel lateral (escritorio) / hoja inferior (móvil) ───────── */
export function Sheet({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <>
      <div className="overlay" onClick={onClose} />
      <div className={`sheet ${wide ? 'wide' : ''}`} role="dialog">
        <div className="sheet-head"><h2>{title}</h2><IconButton icon={X} label="Cerrar" onClick={onClose} /></div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </>,
    document.body,
  )
}

/* ───────── Avisos (toast) y confirmación ───────── */
type ToastT = { id: number; text: string; kind: 'ok' | 'error' }
type ConfirmT = { text: string; detail?: string; danger?: boolean; ok: string; resolve: (v: boolean) => void }
const UiCtx = createContext<{ toast: (t: string, k?: 'ok' | 'error') => void; confirm: (text: string, o?: { detail?: string; danger?: boolean; ok?: string }) => Promise<boolean> } | null>(null)

let globalUi: { toast: (t: string, k?: 'ok' | 'error') => void; confirm: (text: string, o?: { detail?: string; danger?: boolean; ok?: string }) => Promise<boolean> } | null = null
/** toast('Guardado') desde cualquier sitio */
export const toast = (t: string, k: 'ok' | 'error' = 'ok') => globalUi?.toast(t, k)
/** if (await confirmar('¿Borrar?', { danger: true })) … */
export const confirmar = (text: string, o?: { detail?: string; danger?: boolean; ok?: string }) => globalUi?.confirm(text, o) ?? Promise.resolve(window.confirm(text))
/** Envuelve una acción: si falla, muestra el error. */
export async function intenta<T>(fn: () => Promise<T>, ok?: string): Promise<T | undefined> {
  try { const r = await fn(); if (ok) toast(ok); return r } catch (e) { toast(e instanceof Error ? e.message : String(e), 'error'); return undefined }
}

export function UiProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastT[]>([])
  const [conf, setConf] = useState<ConfirmT | null>(null)
  const toastFn = useCallback((text: string, kind: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, text, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 5000 : 2600)
  }, [])
  const confirmFn = useCallback((text: string, o?: { detail?: string; danger?: boolean; ok?: string }) =>
    new Promise<boolean>((resolve) => setConf({ text, detail: o?.detail, danger: o?.danger, ok: o?.ok ?? (o?.danger ? 'Borrar' : 'Aceptar'), resolve })), [])
  globalUi = { toast: toastFn, confirm: confirmFn }
  const close = (v: boolean) => { conf?.resolve(v); setConf(null) }
  return (
    <UiCtx.Provider value={globalUi}>
      {children}
      {createPortal(
        <div className="toasts">{toasts.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.kind === 'ok' ? <Check size={17} /> : <AlertTriangle size={17} />}{t.text}</div>)}</div>,
        document.body,
      )}
      {conf && createPortal(
        <>
          <div className="overlay" style={{ zIndex: 90 }} onClick={() => close(false)} />
          <div className="dialog">
            <h3>{conf.text}</h3>
            {conf.detail && <p className="muted small">{conf.detail}</p>}
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <Button variant="ghost" onClick={() => close(false)}>Cancelar</Button>
              <Button variant={conf.danger ? 'danger' : 'primary'} onClick={() => close(true)} autoFocus>{conf.ok}</Button>
            </div>
          </div>
        </>,
        document.body,
      )}
    </UiCtx.Provider>
  )
}
export const useUi = () => useContext(UiCtx)!

export { Attachments } from './Attachments'
