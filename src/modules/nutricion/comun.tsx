// Piezas comunes del módulo Nutrición
import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useSession } from '../../lib/session'
import { addDaysStr, cap, todayStr } from '../../lib/format'
import { IconButton, Button, Segmented } from '../../ui'
import { f } from './util'

export function PersonaToggle({ uid, onChange }: { uid: string; onChange: (v: string) => void }) {
  const s = useSession()
  if (!s.partner || !s.me) return null
  return (
    <Segmented value={uid} onChange={onChange} options={[
      { value: s.me.id, label: <span className="row" style={{ gap: 6 }}><span className="nut-pdot" style={{ background: s.me.color }} />Yo</span> },
      { value: s.partner.id, label: <span className="row" style={{ gap: 6 }}><span className="nut-pdot" style={{ background: s.partner.color }} />{s.partner.display_name}</span> },
    ]} />
  )
}

/* ───────── Navegación por días ───────── */
export function DayNav({ value, onChange }: { value: string; onChange: (d: string) => void }) {
  const hoy = todayStr()
  const label = value === hoy ? 'Hoy' : value === addDaysStr(hoy, -1) ? 'Ayer' : value === addDaysStr(hoy, 1) ? 'Mañana' : cap(f(value, 'EEEE'))
  return (
    <div className="nut-daynav">
      <IconButton icon={ChevronLeft} label="Día anterior" onClick={() => onChange(addDaysStr(value, -1))} />
      <label className="nut-daynav-label">
        <b>{label}</b><span className="muted small">{f(value, "d 'de' MMMM")}</span>
        <input type="date" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} aria-label="Elegir día" />
      </label>
      <IconButton icon={ChevronRight} label="Día siguiente" onClick={() => onChange(addDaysStr(value, 1))} />
      {value !== hoy && <Button size="sm" variant="ghost" onClick={() => onChange(hoy)}>Hoy</Button>}
    </div>
  )
}

/* ───────── Anillo de progreso ───────── */
export function Anillo({ value, max, size = 132, stroke = 12, color = 'var(--primary)', children }: {
  value: number; max: number | null; size?: number; stroke?: number; color?: string; children?: ReactNode
}) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r
  const pct = max ? Math.min(1, value / max) : 0
  const over = !!max && value > max * 1.05
  return (
    <div className="nut-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={over ? 'var(--danger)' : color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dashoffset .5s ease' }} />
      </svg>
      <div className="nut-ring-in">{children}</div>
    </div>
  )
}

