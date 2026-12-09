// Vacaciones de los dos: saldo por persona, días que se tocan en el calendario y periodos.
import { useMemo, useState, type CSSProperties } from 'react'
import { addMonths } from 'date-fns'
import { Check, ChevronLeft, ChevronRight, Heart, Settings2, Trash2, TreePalm } from 'lucide-react'
import { api, useLoad } from '../../lib/api'
import { useSession } from '../../lib/session'
import { cap, fmt, num, todayStr } from '../../lib/format'
import type { Profile, VacationAllowance, VacationDay } from '../../lib/types'
import { Avatar, Badge, Button, Card, Empty, Field, IconButton, Input, Loading, Page, Progress, Segmented, Sheet, confirmar, intenta, toast } from '../../ui'
import { REGION_NAME, TABS, WEEKDAYS, ds, holidaySet, isWorkday, monthGrid, pd, periods, range, sameMonth } from './shared'

const DEFAULT_DAYS = 23
type Kind = 'aprobada' | 'solicitada' | 'medio'

interface PersonVac {
  p: Profile; allow: VacationAllowance | undefined; hol: Set<string>; naturales: boolean
  days: VacationDay[]; map: Map<string, VacationDay>
  total: number; gastados: number; solicitados: number; disfrutados: number; restantes: number
}

export const periodLabel = (a: string, b: string) =>
  a === b ? fmt(a, 'd MMM') : sameMonth(a, b) ? `${Number(a.slice(8))}–${fmt(b, 'd MMM')}` : `${fmt(a, 'd MMM')} – ${fmt(b, 'd MMM')}`
const dias = (n: number) => `${num(n, n % 1 ? 1 : 0)} ${n === 1 ? 'día' : 'días'}`

export default function Vacaciones() {
  const s = useSession()
  const today = todayStr()
  const [year, setYear] = useState(Number(today.slice(0, 4)))
  const [view, setView] = useState<'mes' | 'año'>('mes')
  const [month, setMonth] = useState(today.slice(0, 8) + '01')
  const [mode, setMode] = useState<'dia' | 'rango'>('dia')
  const [kind, setKind] = useState<Kind>('aprobada')
  const [anchor, setAnchor] = useState<string | null>(null)
  const [allowOpen, setAllowOpen] = useState(false)

  const { data, loading } = useLoad(async () => {
    const [vac, allow, holidays] = await Promise.all([
      api.list('vacation_days', { where: [['date', 'gte', `${year}-01-01`], ['date', 'lte', `${year}-12-31`]], order: [['date', 'asc']] }),
      api.list('vacation_allowances', { where: [['year', 'eq', year]] }),
      api.list('holidays'),
    ])
    return { vac, allow, holidays }
  }, [year], ['vacation_days', 'vacation_allowances', 'holidays'])

  const people = useMemo(() => [s.me, s.partner].filter(Boolean) as Profile[], [s.me, s.partner])
  const pv: PersonVac[] = useMemo(() => {
    if (!data) return []
    return people.map((p) => {
      const allow = data.allow.find((a) => a.user_id === p.id)
      const naturales = allow?.count_mode === 'naturales'
      const hol = holidaySet(data.holidays, p.holiday_region)
      const days = data.vac.filter((v) => v.user_id === p.id)
      const worth = (v: VacationDay) => (naturales || isWorkday(v.date, hol) ? (v.half_day ? 0.5 : 1) : 0)
      const gastados = days.filter((v) => v.status === 'aprobada').reduce((t, v) => t + worth(v), 0)
      const solicitados = days.filter((v) => v.status === 'solicitada').reduce((t, v) => t + worth(v), 0)
      const disfrutados = days.filter((v) => v.status === 'aprobada' && v.date <= today).reduce((t, v) => t + worth(v), 0)
      const total = allow ? Number(allow.days_total) + Number(allow.carry_over) : DEFAULT_DAYS
      return { p, allow, hol, naturales, days, map: new Map(days.map((v) => [v.date, v])), total, gastados, solicitados, disfrutados, restantes: total - gastados - solicitados }
    })
  }, [data, people, today])

  const mine = pv.find((x) => x.p.id === s.uid)
  const other = pv.find((x) => x.p.id !== s.uid)
  const both = useMemo(() => (mine && other ? mine.days.filter((v) => other.map.has(v.date)).map((v) => v.date) : []), [mine, other])
  const bothSet = useMemo(() => new Set(both), [both])

  const canMark = (d: string) => !!mine && (mine.naturales || isWorkday(d, mine.hol))
  const newRow = (d: string) => ({ date: d, half_day: kind === 'medio', status: kind === 'solicitada' ? 'solicitada' as const : 'aprobada' as const })

  const tap = async (d: string) => {
    if (!mine || d.slice(0, 4) !== String(year)) return
    if (mode === 'rango') {
      if (!anchor) { setAnchor(d); return }
      const [a, b] = anchor < d ? [anchor, d] : [d, anchor]
      setAnchor(null)
      const ds_ = range(a, b).filter(canMark)
      if (!ds_.length) { toast('En ese rango no hay días laborables', 'error'); return }
      if (ds_.every((x) => mine.map.has(x))) {
        await intenta(() => api.removeWhere('vacation_days', [['user_id', 'eq', s.uid], ['date', 'in', ds_]]), `Quitados ${dias(ds_.length)}`)
      } else {
        const add = ds_.filter((x) => !mine.map.has(x))
        await intenta(() => api.insertMany('vacation_days', add.map(newRow)), `Marcados ${dias(add.length)}`)
      }
      return
    }
    const cur = mine.map.get(d)
    if (cur) { await intenta(() => api.remove('vacation_days', cur.id)); return }
    if (!canMark(d)) { toast('Ese día no es laborable para ti', 'error'); return }
    await intenta(() => api.insert('vacation_days', newRow(d)))
  }

  const shiftMonth = (n: number) => {
    const m = ds(addMonths(pd(month), n))
    setMonth(m)
    if (Number(m.slice(0, 4)) !== year) setYear(Number(m.slice(0, 4)))
  }
  const shiftYear = (n: number) => {
    const y = year + n
    setYear(y)
    setMonth(String(y) === today.slice(0, 4) ? today.slice(0, 8) + '01' : `${y}-01-01`)
    setAnchor(null)
  }

  const meColor = s.color(s.uid), paColor = other ? s.color(other.p.id) : 'var(--accent)'
  const vars = { '--me': meColor, '--pa': paColor } as CSSProperties

  const cell = (d: string, inMonth: boolean) => {
    if (!inMonth) return <span key={d} className="pk out" />
    const m = mine?.map.get(d), o = other?.map.get(d)
    const off = mine ? !isWorkday(d, mine.hol) : false
    const hol = mine?.hol.has(d)
    const cls = ['pk', off && !m && 'off', hol && !m && 'hol', d === today && 'today', m && 'me', m?.half_day && 'half', m?.status === 'solicitada' && 'req',
      bothSet.has(d) && 'both', anchor === d && 'anchor'].filter(Boolean).join(' ')
    const tip = [fmt(d, "EEEE d 'de' MMMM"), m && `Tú${m.half_day ? ' (medio día)' : ''}${m.status === 'solicitada' ? ' · solicitada' : ''}`, o && `${s.name(o.user_id)}${o.half_day ? ' (medio día)' : ''}`, hol && 'Festivo'].filter(Boolean).join(' · ')
    return (
      <button key={d} type="button" className={cls} onClick={() => tap(d)} title={tip}>
        <span>{Number(d.slice(8))}</span>
        {bothSet.has(d) && <Heart size={12} className="both-ico" fill="currentColor" />}
        {hol && <span className="lbl">Festivo</span>}
        {o && <span className={`pa ${o.half_day ? 'half' : ''} ${o.status === 'solicitada' ? 'req' : ''}`} />}
      </button>
    )
  }

  if (loading && !data) return <Page title="Calendario" tabs={TABS}><Loading /></Page>

  return (
    <Page title="Calendario" tabs={TABS}
      actions={<div className="cal-nav">
        <IconButton icon={ChevronLeft} label="Año anterior" onClick={() => shiftYear(-1)} />
        <span className="cal-title" style={{ margin: 0 }}>Vacaciones {year}</span>
        <IconButton icon={ChevronRight} label="Año siguiente" onClick={() => shiftYear(1)} />
      </div>}>
      <div className="grid-2">
        {pv.map((x) => <PersonCard key={x.p.id} x={x} isMe={x.p.id === s.uid} onSet={() => setAllowOpen(true)} />)}
      </div>

      <Card>
        <div className="stack">
          <div className="cal-tools">
            <div className="cal-nav">
              {view === 'mes' && <IconButton icon={ChevronLeft} label="Mes anterior" onClick={() => shiftMonth(-1)} />}
              {view === 'mes' && <IconButton icon={ChevronRight} label="Mes siguiente" onClick={() => shiftMonth(1)} />}
              <span className="cal-title">{view === 'mes' ? cap(fmt(month, 'MMMM')) : `Año ${year}`}</span>
              {both.length > 0 && <Badge tone="warn"><Heart size={12} fill="currentColor" /> Coincidís {dias(both.length)}</Badge>}
            </div>
            <Segmented value={view} onChange={setView} options={[{ value: 'mes', label: 'Mes' }, { value: 'año', label: 'Año entero' }]} />
          </div>
          <div className="cal-tools">
            <Segmented value={mode} onChange={(v) => { setMode(v); setAnchor(null) }} options={[{ value: 'dia', label: 'Día a día' }, { value: 'rango', label: 'Rango' }]} />
            <Segmented value={kind} onChange={setKind} options={[{ value: 'aprobada', label: 'Aprobada' }, { value: 'solicitada', label: 'Solicitada' }, { value: 'medio', label: 'Medio día' }]} />
          </div>
          {mode === 'rango' && <p className="small muted">{anchor ? <>Desde el <b>{fmt(anchor, 'd MMM')}</b>. Toca el último día.</> : 'Toca el primer día y luego el último.'}</p>}

          <div style={vars}>
            {view === 'mes' ? (
              <>
                <div className="pk-dow">{WEEKDAYS.map((w) => <span key={w}>{w}</span>)}</div>
                <div className="pk-grid">{monthGrid(month).map((d) => cell(d, sameMonth(d, month)))}</div>
              </>
            ) : (
              <div className="yr-grid">
                {Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}-01`).map((m) => {
                  const nMine = mine ? mine.days.filter((v) => sameMonth(v.date, m)).length : 0
                  return (
                    <div key={m} className="yr-month">
                      <h4>{fmt(m, 'MMMM')}{nMine > 0 && <span>{nMine} {nMine === 1 ? 'día' : 'días'}</span>}</h4>
                      <div className="pk-dow">{WEEKDAYS.map((w) => <span key={w}>{w}</span>)}</div>
                      <div className="pk-grid">{monthGrid(m).slice(0, 42).map((d) => cell(d, sameMonth(d, m)))}</div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="vac-legend">
            <span><i style={{ background: meColor }} />Tus días</span>
            <span><i style={{ background: `repeating-linear-gradient(135deg, ${meColor} 0 4px, transparent 4px 8px)` }} />Solicitados</span>
            {other && <span><i style={{ background: paColor, height: 5 }} />{other.p.display_name}</span>}
            {other && <span><Heart size={13} style={{ color: 'var(--accent)' }} fill="currentColor" />Coincidís</span>}
          </div>
        </div>
      </Card>

      {mine && <AllowanceSheet open={allowOpen} onClose={() => setAllowOpen(false)} year={year} allow={mine.allow} />}
    </Page>
  )
}

function PersonCard({ x, isMe, onSet }: { x: PersonVac; isMe: boolean; onSet: () => void }) {
  const s = useSession()
  const color = s.color(x.p.id)
  const groups = periods(x.days, x.naturales ? new Set<string>() : x.hol)
  const worth = (v: VacationDay) => (x.naturales || isWorkday(v.date, x.hol) ? (v.half_day ? 0.5 : 1) : 0)
  const used = x.gastados + x.solicitados
  return (
    <Card className="vac-person" style={{ '--c': color } as CSSProperties}>
      <div className="stack">
        <div className="between">
          <div className="row">
            <Avatar id={x.p.id} size={36} />
            <div className="stack-sm" style={{ gap: 0 }}>
              <b>{isMe ? 'Tú' : x.p.display_name}</b>
              <span className="tiny faint">Festivos de {REGION_NAME[x.p.holiday_region]}{x.naturales ? ' · días naturales' : ''}</span>
            </div>
          </div>
          {isMe && (x.allow
            ? <IconButton icon={Settings2} label="Días del año" onClick={onSet} />
            : <Button size="sm" variant="outline" onClick={onSet}>Fijar días</Button>)}
        </div>
        <div className="row" style={{ alignItems: 'flex-end', gap: 10 }}>
          <span className="big">{num(x.restantes, x.restantes % 1 ? 1 : 0)}</span>
          <span className="muted small" style={{ paddingBottom: 3 }}>de {num(x.total, x.total % 1 ? 1 : 0)} días libres{!x.allow && <span className="faint"> · por defecto</span>}</span>
        </div>
        <Progress value={used} max={x.total} color={color} />
        <div className="vac-nums">
          <div><b>{num(x.gastados, x.gastados % 1 ? 1 : 0)}</b><span>Gastados</span></div>
          <div><b>{num(x.solicitados, x.solicitados % 1 ? 1 : 0)}</b><span>Solicitados</span></div>
          <div><b>{num(x.disfrutados, x.disfrutados % 1 ? 1 : 0)}</b><span>Ya disfrutados</span></div>
        </div>
        {x.restantes < 0 && <Badge tone="bad">Te pasas {dias(-x.restantes)}</Badge>}
        {groups.length === 0 ? (
          <Empty icon={TreePalm} title="Sin vacaciones marcadas" text={isMe ? 'Toca los días en el calendario de abajo.' : undefined} />
        ) : (
          <div>
            {groups.map((g) => {
              const a = g[0].date, b = g[g.length - 1].date
              const n = g.reduce((t, v) => t + worth(v), 0)
              const req = g.some((v) => v.status === 'solicitada')
              const past = b < todayStr()
              return (
                <div key={a} className="vac-per">
                  <span className="grow"><span className="when" style={past ? { color: 'var(--text-3)' } : undefined}>{periodLabel(a, b)}</span> <span className="n">· {dias(n)}</span></span>
                  {req && <Badge tone="warn">Solicitada</Badge>}
                  {isMe && req && <IconButton size="sm" icon={Check} label="Marcar aprobada" onClick={() => intenta(() => api.updateWhere('vacation_days', [['id', 'in', g.map((v) => v.id)]], { status: 'aprobada' }), 'Aprobada')} />}
                  {isMe && <IconButton size="sm" icon={Trash2} label="Quitar periodo" onClick={async () => {
                    if (await confirmar(`¿Quitar ${periodLabel(a, b)}?`, { danger: true, ok: 'Quitar' })) intenta(() => api.removeWhere('vacation_days', [['id', 'in', g.map((v) => v.id)]]), 'Periodo quitado')
                  }} />}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </Card>
  )
}

function AllowanceSheet({ open, onClose, year, allow }: { open: boolean; onClose: () => void; year: number; allow: VacationAllowance | undefined }) {
  const s = useSession()
  const [total, setTotal] = useState('')
  const [carry, setCarry] = useState('')
  const [mode, setMode] = useState<VacationAllowance['count_mode']>('laborables')
  const [prevOpen, setPrevOpen] = useState(false)
  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open) { setTotal(String(allow?.days_total ?? DEFAULT_DAYS)); setCarry(String(allow?.carry_over ?? 0)); setMode(allow?.count_mode ?? 'laborables') }
  }
  const save = async () => {
    const r = await intenta(() => api.upsert('vacation_allowances', { user_id: s.uid, year, days_total: Number(total) || 0, carry_over: Number(carry) || 0, count_mode: mode }, 'user_id,year'), 'Días guardados')
    if (r) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={`Tus vacaciones de ${year}`}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={save}>Guardar</Button></>}>
      <div className="form-grid">
        <Field label="Días del año"><Input type="number" min={0} step={0.5} value={total} onChange={(e) => setTotal(e.target.value)} /></Field>
        <Field label="Arrastrados del año anterior"><Input type="number" min={0} step={0.5} value={carry} onChange={(e) => setCarry(e.target.value)} /></Field>
      </div>
      <Field label="Se cuentan" hint={mode === 'laborables' ? 'Sin sábados, domingos ni festivos' : 'Todos los días, también fines de semana'}>
        <Segmented value={mode} onChange={setMode} options={[{ value: 'laborables', label: 'Laborables' }, { value: 'naturales', label: 'Naturales' }]} />
      </Field>
    </Sheet>
  )
}

