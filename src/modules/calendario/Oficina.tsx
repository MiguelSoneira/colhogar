// Días de oficina de cada uno: mes que se toca, patrón semanal y resumen.
import { useMemo, useState, type CSSProperties } from 'react'
import { addMonths } from 'date-fns'
import { Building2, ChevronLeft, ChevronRight, Laptop, Plane, Repeat, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { api, useLoad } from '../../lib/api'
import { useSession } from '../../lib/session'
import { addDaysStr, cap, fmt, todayStr } from '../../lib/format'
import type { OfficeDay, Profile } from '../../lib/types'
import { Avatar, Button, Card, Chip, Field, IconButton, Input, Loading, Page, Segmented, Sheet, Stat, intenta, toast } from '../../ui'
import { TABS, WEEKDAYS, WEEKDAYS_LONG, ds, holidaySet, isWeekend, monthGrid, pd, range, sameMonth, weekday } from './shared'

type Kind = OfficeDay['kind']
const KINDS: { value: Kind; label: string; icon: LucideIcon }[] = [
  { value: 'oficina', label: 'Oficina', icon: Building2 }, { value: 'teletrabajo', label: 'Teletrabajo', icon: Laptop }, { value: 'viaje', label: 'Viaje', icon: Plane },
]
const kindIcon = (k: Kind) => KINDS.find((x) => x.value === k)!.icon

export default function Oficina() {
  const s = useSession()
  const today = todayStr()
  const [month, setMonth] = useState(today.slice(0, 8) + '01')
  const [kind, setKind] = useState<Kind>('oficina')
  const [patOpen, setPatOpen] = useState(false)

  const { data, loading } = useLoad(async () => {
    const [office, holidays, vac] = await Promise.all([
      api.list('office_days', { order: [['date', 'asc']] }),
      api.list('holidays'),
      api.list('vacation_days', { where: [['user_id', 'eq', s.uid]] }),
    ])
    return { office, holidays, vac }
  }, [s.uid], ['office_days', 'holidays', 'vacation_days'])

  const people = useMemo(() => [s.me, s.partner].filter(Boolean) as Profile[], [s.me, s.partner])
  const byUser = useMemo(() => {
    const m = new Map<string, Map<string, OfficeDay>>()
    for (const p of people) m.set(p.id, new Map())
    for (const o of data?.office ?? []) m.get(o.user_id)?.set(o.date, o)
    return m
  }, [data, people])
  const myHol = useMemo(() => holidaySet(data?.holidays ?? [], s.me?.holiday_region ?? 'madrid'), [data, s.me?.holiday_region])
  const myVac = useMemo(() => new Set((data?.vac ?? []).map((v) => v.date)), [data])
  const mine = byUser.get(s.uid) ?? new Map<string, OfficeDay>()
  const partner = s.partner ? byUser.get(s.partner.id) ?? new Map<string, OfficeDay>() : new Map<string, OfficeDay>()

  const tap = async (d: string) => {
    const cur = mine.get(d)
    if (cur && cur.kind === kind) { await intenta(() => api.remove('office_days', cur.id)); return }
    if (cur) { await intenta(() => api.update('office_days', cur.id, { kind })); return }
    await intenta(() => api.insert('office_days', { date: d, kind }))
  }

  // Resumen del mes
  const inMonth = (m: Map<string, OfficeDay>, k: Kind) => [...m.values()].filter((o) => o.kind === k && sameMonth(o.date, month))
  const coin = inMonth(mine, 'oficina').filter((o) => partner.get(o.date)?.kind === 'oficina').map((o) => o.date)
  const coinSet = new Set(coin)

  const meColor = s.color(s.uid)
  if (loading && !data) return <Page title="Calendario" tabs={TABS}><Loading /></Page>

  return (
    <Page title="Calendario" tabs={TABS}
      actions={<Button variant="primary" icon={Repeat} onClick={() => setPatOpen(true)}>Repetir patrón semanal</Button>}>
      <div className="grid-3">
        {people.map((p) => {
          const m = byUser.get(p.id)!
          const n = inMonth(m, 'oficina').length, tele = inMonth(m, 'teletrabajo').length, trip = inMonth(m, 'viaje').length
          return (
            <Card key={p.id}>
              <div className="row" style={{ gap: 12 }}>
                <Avatar id={p.id} size={38} />
                <Stat label={p.id === s.uid ? 'Tú en la oficina' : `${p.display_name} en la oficina`} value={`${n} ${n === 1 ? 'día' : 'días'}`} color={s.color(p.id)}
                  sub={[tele && `${tele} de teletrabajo`, trip && `${trip} de viaje`].filter(Boolean).join(' · ') || cap(fmt(month, 'MMMM'))} />
              </div>
            </Card>
          )
        })}
        {s.partner && (
          <Card>
            <div className="row" style={{ gap: 12 }}>
              <span className="icon-tile" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}><Users size={20} /></span>
              <Stat label="Coincidís" value={`${coin.length} ${coin.length === 1 ? 'día' : 'días'}`} color="var(--accent)"
                sub={coin.length ? coin.slice(0, 6).map((d) => fmt(d, 'EEE d')).join(', ') + (coin.length > 6 ? '…' : '') : 'Ningún día los dos'} />
            </div>
          </Card>
        )}
      </div>

      <Card>
        <div className="stack">
          <div className="cal-tools">
            <div className="cal-nav">
              <IconButton icon={ChevronLeft} label="Mes anterior" onClick={() => setMonth(ds(addMonths(pd(month), -1)))} />
              <IconButton icon={ChevronRight} label="Mes siguiente" onClick={() => setMonth(ds(addMonths(pd(month), 1)))} />
              <span className="cal-title">{cap(fmt(month, 'MMMM'))}<span className="y">{month.slice(0, 4)}</span></span>
              {!sameMonth(month, today) && <Button size="sm" variant="outline" onClick={() => setMonth(today.slice(0, 8) + '01')}>Hoy</Button>}
            </div>
            <Segmented value={kind} onChange={setKind} options={KINDS} />
          </div>

          <div style={{ '--me': meColor } as CSSProperties}>
            <div className="pk-dow">{WEEKDAYS.map((w) => <span key={w}>{w}</span>)}</div>
            <div className="pk-grid">
              {monthGrid(month).map((d) => {
                if (!sameMonth(d, month)) return <span key={d} className="pk out" />
                const a = mine.get(d), b = partner.get(d)
                const off = isWeekend(d) || myHol.has(d)
                const cls = ['pk', off && 'off', myHol.has(d) && 'hol', d === today && 'today', coinSet.has(d) && 'co'].filter(Boolean).join(' ')
                return (
                  <button key={d} type="button" className={cls} onClick={() => tap(d)} title={fmt(d, "EEEE d 'de' MMMM")}>
                    <span>{Number(d.slice(8))}{myVac.has(d) && <span className="tiny faint"> · vac.</span>}</span>
                    <span className="pk-tags">
                      {a && <Tag o={a} solid label="Tú" />}
                      {b && <Tag o={b} label={s.name(b.user_id)} />}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
          <div className="vac-legend">
            {people.map((p) => <span key={p.id}><i style={{ background: s.color(p.id) }} />{p.id === s.uid ? 'Tú' : p.display_name}</span>)}
            <span><Building2 size={13} />Oficina</span><span><Laptop size={13} />Teletrabajo</span><span><Plane size={13} />Viaje</span>
          </div>
        </div>
      </Card>

      <PatternSheet open={patOpen} onClose={() => setPatOpen(false)} existing={mine} hol={myHol} vac={myVac} />
    </Page>
  )
}

function Tag({ o, label, solid }: { o: OfficeDay; label: string; solid?: boolean }) {
  const s = useSession()
  const I = kindIcon(o.kind)
  return (
    <span className={`pk-tag ${solid && o.kind === 'oficina' ? 'solid' : ''}`} style={{ '--c': s.color(o.user_id) } as CSSProperties}>
      <I size={11} style={{ flexShrink: 0 }} /><span className="x ellipsis">{label}</span>
    </span>
  )
}

function PatternSheet({ open, onClose, existing, hol, vac }: { open: boolean; onClose: () => void; existing: Map<string, OfficeDay>; hol: Set<string>; vac: Set<string> }) {
  const today = todayStr()
  const [wd, setWd] = useState<number[]>([1, 3])
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(addDaysStr(today, 55))
  const [kind, setKind] = useState<Kind>('oficina')
  const dates = useMemo(() => (from && to && from <= to ? range(from, to) : [])
    .filter((d) => wd.includes(weekday(d)) && !hol.has(d) && !vac.has(d) && !existing.has(d)), [from, to, wd, hol, vac, existing])
  const save = async () => {
    if (!dates.length) { toast('No hay días que añadir', 'error'); return }
    const r = await intenta(() => api.insertMany('office_days', dates.map((date) => ({ date, kind }))), `Añadidos ${dates.length} días`)
    if (r) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Repetir patrón semanal"
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={save} disabled={!dates.length}>Añadir {dates.length} {dates.length === 1 ? 'día' : 'días'}</Button></>}>
      <Field label="Qué días">
        <div className="row-wrap">
          {WEEKDAYS_LONG.slice(0, 5).map((w, i) => <Chip key={w} on={wd.includes(i)} onClick={() => setWd(wd.includes(i) ? wd.filter((x) => x !== i) : [...wd, i].sort())}>{w}</Chip>)}
        </div>
      </Field>
      <div className="form-grid">
        <Field label="Desde"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="Hasta"><Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      <Field label="Como"><Segmented value={kind} onChange={setKind} options={KINDS} /></Field>
      <p className="small muted">Se saltan tus festivos, tus vacaciones y los días que ya tienes marcados.</p>
    </Sheet>
  )
}
