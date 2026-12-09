// Pantalla principal: mes, semana y agenda, con capas y el panel del día.
import { createContext, useContext, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { addMonths, addWeeks } from 'date-fns'
import { Building2, CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, Flag, Gift, List, MapPin, Plane, Plus, Repeat, Sparkles, Tags, TreePalm, Columns3 } from 'lucide-react'
import { useSession } from '../../lib/session'
import { cap, fmt, todayStr } from '../../lib/format'
import type { CalEvent, Chore, EventCategory, Holiday, OfficeDay, VacationDay } from '../../lib/types'
import { Avatar, Badge, Button, Card, Empty, Fab, IconButton, Loading, Page, Segmented } from '../../ui'
import { CategoriasSheet, EventFicha, EventForm, FestivosSheet } from './EventoSheet'
import {
  TABS, isoDay, useCalData, addD, catIcon, ds, eventOwner, holidaysByDay, isWeekend, loadLayers, monthGrid, occurrences, pd, periods,
  holidaySet, range, saveLayers, sameMonth, weekDays, weekday, WEEKDAYS, type DayHoliday, type Layer, type Occ, type Region,
} from './shared'

type View = 'mes' | 'semana' | 'agenda'
const cv = (c: string) => ({ '--c': c }) as CSSProperties
const HOL = 'var(--danger)', VAC = 'var(--success)', OFI = 'var(--info)', LIM = 'var(--warning)'

interface DayInfo { occ: Occ[]; hol: DayHoliday[]; vac: VacationDay[]; office: OfficeDay[]; chores: Chore[] }
const emptyDay = (): DayInfo => ({ occ: [], hol: [], vac: [], office: [], chores: [] })

export default function CalendarioPage() {
  const s = useSession()
  const today = todayStr()
  const [params, setParams] = useSearchParams()
  const [view, setViewState] = useState<View>(() => (localStorage.getItem('colhogar-cal-vista') as View) || 'mes')
  const [cursor, setCursor] = useState(params.get('fecha') ?? today)
  const [sel, setSel] = useState(params.get('fecha') ?? today)
  const [layers, setLayers] = useState(loadLayers)
  const [agendaDays, setAgendaDays] = useState(60)
  const [form, setForm] = useState<{ ev?: CalEvent; date?: string } | null>(null)
  const [ficha, setFicha] = useState<{ id: string; day: string } | null>(null)
  const [catsOpen, setCatsOpen] = useState(false)
  const [holOpen, setHolOpen] = useState(false)
  const { data, loading } = useCalData()

  const setView = (v: View) => { setViewState(v); localStorage.setItem('colhogar-cal-vista', v); setCursor(sel) }

  // ?fecha= abre ese día; ?id= abre la ficha del evento
  const qFecha = params.get('fecha'), qId = params.get('id')
  useEffect(() => { if (qFecha && /^\d{4}-\d{2}-\d{2}$/.test(qFecha)) { setCursor(qFecha); setSel(qFecha) } }, [qFecha])
  useEffect(() => {
    if (!qId || !data) return
    const ev = data.events.find((e) => e.id === qId)
    if (ev) setFicha({ id: ev.id, day: qFecha ?? isoDay(ev.start_at) })
    const p = new URLSearchParams(params); p.delete('id'); setParams(p, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qId, data])

  const toggleLayer = (l: Layer) => {
    const n = new Set(layers)
    if (n.has(l)) n.delete(l); else n.add(l)
    setLayers(n); saveLayers(n)
  }

  const regions = useMemo(() => [s.me, s.partner].filter(Boolean).map((p) => p!.holiday_region) as Region[], [s.me, s.partner])

  // Rango visible
  const grid = useMemo(() => monthGrid(cursor), [cursor])
  const week = useMemo(() => weekDays(cursor), [cursor])
  const [from, to] = view === 'mes' ? [grid[0], grid[41]] : view === 'semana' ? [week[0], week[6]] : [today, addD(today, agendaDays)]
  const lo = sel < from ? sel : from, hi = sel > to ? sel : to

  const days = useMemo(() => {
    const map = new Map<string, DayInfo>()
    if (!data) return map
    const get = (d: string) => { let x = map.get(d); if (!x) { x = emptyDay(); map.set(d, x) } return x }
    const layerOf = (ev: CalEvent): Layer => (ev.scope === 'compartido' || !ev.owner_id ? 'compartido' : ev.owner_id === s.uid ? 'mio' : 'pareja')
    for (const o of occurrences(data.events, lo, hi)) {
      if (!layers.has(layerOf(o.ev))) continue
      for (let d = o.startDay < lo ? lo : o.startDay; d <= o.endDay && d <= hi; d = addD(d, 1)) get(d).occ.push(o)
    }
    if (layers.has('festivos')) for (const [d, hs] of holidaysByDay(data.holidays, regions)) if (d >= lo && d <= hi) get(d).hol = hs
    if (layers.has('vacaciones')) for (const v of data.vac) if (v.date >= lo && v.date <= hi) get(v.date).vac.push(v)
    if (layers.has('oficina')) for (const o of data.office) if (o.kind !== 'teletrabajo' && o.date >= lo && o.date <= hi) get(o.date).office.push(o)
    if (layers.has('limpieza')) for (const c of data.chores) if (c.next_due! >= lo && c.next_due! <= hi) get(c.next_due!).chores.push(c)
    return map
  }, [data, lo, hi, layers, regions, s.uid])
  const dayOf = (d: string) => days.get(d) ?? emptyDay()

  const shift = (n: number) => {
    const c = view === 'semana' ? ds(addWeeks(pd(cursor), n)) : ds(addMonths(pd(cursor), n))
    setCursor(c)
    if (view === 'mes') setSel(sameMonth(c, today) ? today : c.slice(0, 8) + '01')
    else setSel(weekDays(c).includes(today) ? today : weekDays(c)[0])
  }
  const goToday = () => { setCursor(today); setSel(today) }
  const pick = (d: string) => { setSel(d); if (view === 'mes' && !sameMonth(d, cursor)) setCursor(d) }
  const openOcc = (o: Occ) => setFicha({ id: o.ev.id, day: o.startDay })
  const newAt = (d?: string) => setForm({ date: d ?? sel })

  const title = view === 'mes'
    ? <>{cap(fmt(cursor, 'MMMM'))}<span className="y">{cursor.slice(0, 4)}</span></>
    : view === 'semana'
      ? <>{sameMonth(week[0], week[6]) ? `${fmt(week[0], 'd')} – ${fmt(week[6], 'd MMM')}` : `${fmt(week[0], 'd MMM')} – ${fmt(week[6], 'd MMM')}`}<span className="y">{week[6].slice(0, 4)}</span></>
      : <>Próximos días</>

  const fichaEv = ficha && data ? data.events.find((e) => e.id === ficha.id) ?? null : null
  const layerDefs: { l: Layer; label: string; color: string }[] = [
    { l: 'mio', label: 'Mío', color: s.color(s.uid) },
    ...(s.partner ? [{ l: 'pareja' as Layer, label: `De ${s.partner.display_name}`, color: s.color(s.partner.id) }] : []),
    { l: 'compartido', label: 'Compartido', color: s.color(null) },
    { l: 'festivos', label: 'Festivos', color: HOL },
    { l: 'vacaciones', label: 'Vacaciones', color: VAC },
    { l: 'oficina', label: 'Oficina', color: OFI },
    { l: 'limpieza', label: 'Limpieza', color: LIM },
  ]

  return (
    <Page title="Calendario" tabs={TABS}
      actions={<>
        <Button variant="ghost" icon={Flag} onClick={() => setHolOpen(true)} className="hide-mobile">Festivos</Button>
        <Button variant="ghost" icon={Tags} onClick={() => setCatsOpen(true)} className="hide-mobile">Categorías</Button>
        <Button variant="primary" icon={Plus} onClick={() => newAt()} className="hide-mobile">Nuevo evento</Button>
        <span className="only-mobile row">
          <IconButton icon={Flag} label="Festivos" onClick={() => setHolOpen(true)} />
          <IconButton icon={Tags} label="Categorías" onClick={() => setCatsOpen(true)} />
        </span>
      </>}>
      <div className="stack">
        <div className="cal-toolbar">
          <div className="cal-nav">
            {view !== 'agenda' && <IconButton icon={ChevronLeft} label="Anterior" onClick={() => shift(-1)} />}
            {view !== 'agenda' && <IconButton icon={ChevronRight} label="Siguiente" onClick={() => shift(1)} />}
            <span className="cal-title">{title}</span>
            {(view === 'agenda' ? false : !(view === 'mes' ? sameMonth(cursor, today) : week.includes(today))) && <Button size="sm" variant="outline" onClick={goToday}>Hoy</Button>}
          </div>
          <Segmented value={view} onChange={setView} options={[
            { value: 'mes', label: 'Mes', icon: CalendarDays }, { value: 'semana', label: 'Semana', icon: Columns3 }, { value: 'agenda', label: 'Agenda', icon: List },
          ]} />
        </div>
        <div className="cal-layers">
          {layerDefs.map((x) => (
            <button key={x.l} type="button" className={`cal-layer ${layers.has(x.l) ? 'on' : ''}`} style={cv(x.color)} onClick={() => toggleLayer(x.l)} aria-pressed={layers.has(x.l)}>
              <i />{x.label}
            </button>
          ))}
        </div>
      </div>

      {loading && !data ? <Loading /> : (
        <CatsCtx.Provider value={data?.cats ?? []}>
        <div className={`cal-layout ${view === 'agenda' ? 'full' : ''}`}>
          {view === 'mes' && <MonthView grid={grid} cursor={cursor} sel={sel} today={today} dayOf={dayOf} onPick={pick} onNew={newAt} onOcc={openOcc} />}
          {view === 'semana' && <WeekView week={week} sel={sel} today={today} dayOf={dayOf} onPick={setSel} onNew={newAt} onOcc={openOcc} />}
          {view === 'agenda' && <AgendaView from={today} to={addD(today, agendaDays)} today={today} dayOf={dayOf} onOcc={openOcc} more={() => setAgendaDays(agendaDays + 60)} onNew={() => newAt(today)}
            vacPeriods={data ? vacPeriodsIn(data.vac, data.holidays, s.profiles.map((p) => ({ id: p.id, region: p.holiday_region })), today, addD(today, agendaDays), layers.has('vacaciones')) : new Map()} />}
          {view !== 'agenda' && (
            <div className={view === 'semana' ? 'hide-mobile' : ''}>
              <DayPanel day={sel} info={dayOf(sel)} today={today} onOcc={openOcc} onNew={() => newAt(sel)} />
            </div>
          )}
        </div>
        </CatsCtx.Provider>
      )}

      <div className="only-mobile"><Fab icon={Plus} label="Nuevo evento" onClick={() => newAt()} /></div>

      <EventForm open={!!form} onClose={() => setForm(null)} ev={form?.ev} date={form?.date} cats={data?.cats ?? []}
        onSaved={(e) => { if (!form?.ev) { const d = e.start_at ? ds(new Date(e.start_at)) : sel; setSel(d); if (view !== 'agenda') setCursor(d) } }} />
      {ficha && fichaEv && !form && (
        <EventFicha ev={fichaEv} day={ficha.day} cats={data?.cats ?? []} onClose={() => setFicha(null)} onEdit={() => setForm({ ev: fichaEv })} />
      )}
      <CategoriasSheet open={catsOpen} onClose={() => setCatsOpen(false)} cats={data?.cats ?? []} />
      <FestivosSheet open={holOpen} onClose={() => setHolOpen(false)} holidays={data?.holidays ?? []} regions={regions} />
    </Page>
  )
}

const CatsCtx = createContext<EventCategory[]>([])

/* ───────── Piezas de un evento ───────── */
function useEvLook() {
  const s = useSession()
  return (o: Occ) => {
    const owner = eventOwner(o.ev)
    return { color: s.color(owner), owner, solid: o.ev.all_day || o.startDay !== o.endDay }
  }
}
const timeOf = (o: Occ) => fmt(o.start, 'HH:mm')

/* ───────── Mes ───────── */
function MonthView({ grid, cursor, sel, today, dayOf, onPick, onNew, onOcc }: {
  grid: string[]; cursor: string; sel: string; today: string; dayOf: (d: string) => DayInfo
  onPick: (d: string) => void; onNew: (d: string) => void; onOcc: (o: Occ) => void
}) {
  const s = useSession()
  const look = useEvLook()
  const MAX = 3
  return (
    <div className="cal-month">
      <div className="cal-dow">{WEEKDAYS.map((w, i) => <span key={w}>{['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'][i]}</span>)}</div>
      <div className="cal-grid">
        {grid.map((d) => {
          const x = dayOf(d)
          const cls = ['cal-cell', !sameMonth(d, cursor) && 'out', isWeekend(d) && 'we', d === today && 'today', d === sel && 'sel', x.hol.length && 'hol'].filter(Boolean).join(' ')
          const vacBy = groupVac(x.vac)
          const pills: ReactNode[] = []
          if (vacBy.length === 2) pills.push(<span key="v" className="cal-pill soft" style={cv(s.color(null))}><TreePalm size={12} /><span className="txt">Vacaciones los dos</span></span>)
          else vacBy.forEach((v) => pills.push(<span key={'v' + v.user_id} className="cal-pill soft" style={cv(s.color(v.user_id))}><TreePalm size={12} /><span className="txt">{s.name(v.user_id)}{v.half_day ? ' · ½' : ''}</span></span>))
          const items: ReactNode[] = x.occ.map((o) => {
            const l = look(o)
            return (
              <button key={o.key} type="button" className={`cal-pill ${l.solid ? 'solid' : ''}`} style={cv(l.color)} onClick={(e) => { e.stopPropagation(); onOcc(o) }} title={o.ev.title}>
                {!l.solid && <span className="d" />}
                {!l.solid && <span className="t">{timeOf(o)}</span>}
                {o.ev.is_secret && <Gift size={11} />}
                <span className="txt">{o.ev.title}</span>
              </button>
            )
          })
          x.chores.forEach((c) => items.push(<Link key={'c' + c.id} to="/casa/tareas" className="cal-pill ghost" style={cv(LIM)} onClick={(e) => e.stopPropagation()} title={c.title}><Sparkles size={12} /><span className="txt">{c.title}</span></Link>))
          const room = Math.max(0, MAX - pills.length)
          const shown = items.length > room + 1 ? items.slice(0, room) : items
          const rest = items.length - shown.length
          const offi = x.office.filter((o) => o.kind === 'oficina'), trip = x.office.filter((o) => o.kind === 'viaje')
          return (
            <div key={d} className={cls} role="button" tabIndex={0} onClick={() => onPick(d)} onDoubleClick={() => onNew(d)}
              onKeyDown={(e) => { if (e.key === 'Enter') onPick(d) }} title={x.hol.map((h) => `${h.name} · ${h.label}`).join('\n') || undefined}>
              <div className="cal-head">
                <span className="cal-num">{Number(d.slice(8))}</span>
                {x.hol[0] && <span className="cal-hol">{x.hol[0].label}</span>}
              </div>
              {pills}
              {shown}
              {rest > 0 && <span className="cal-more">+{rest} más</span>}
              {(offi.length > 0 || trip.length > 0) && (
                <div className="cal-marks">
                  {offi.length > 0 && <span className="cal-mark"><Building2 size={11} />{offi.map((o) => <i key={o.id} style={cv(s.color(o.user_id))} />)}</span>}
                  {trip.length > 0 && <span className="cal-mark"><Plane size={11} />{trip.map((o) => <i key={o.id} style={cv(s.color(o.user_id))} />)}</span>}
                </div>
              )}
              <div className="cal-dots">
                {vacBy.map((v) => <i key={'v' + v.user_id} className="bar" style={cv(s.color(v.user_id))} />)}
                {x.occ.slice(0, 4 - Math.min(vacBy.length, 2)).map((o) => <i key={o.key} style={cv(look(o).color)} />)}
                {x.office.length > 0 && x.occ.length + vacBy.length < 4 && <i className="ring" style={cv(OFI)} />}
                {x.chores.length > 0 && x.occ.length + vacBy.length + (x.office.length ? 1 : 0) < 4 && <i className="ring" style={cv(LIM)} />}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
function groupVac(v: VacationDay[]) {
  const seen = new Map<string, VacationDay>()
  for (const x of v) if (!seen.has(x.user_id)) seen.set(x.user_id, x)
  return [...seen.values()]
}

/* ───────── Semana ───────── */
function WeekView({ week, sel, today, dayOf, onPick, onNew, onOcc }: {
  week: string[]; sel: string; today: string; dayOf: (d: string) => DayInfo; onPick: (d: string) => void; onNew: (d: string) => void; onOcc: (o: Occ) => void
}) {
  const s = useSession()
  const look = useEvLook()
  return (
    <div className="cal-week">
      {week.map((d) => {
        const x = dayOf(d)
        const cls = ['cal-wcol', isWeekend(d) && 'we', d === today && 'today', d === sel && 'sel', x.hol.length && 'hol'].filter(Boolean).join(' ')
        const vacBy = groupVac(x.vac)
        return (
          <div key={d} className={cls}>
            <div className="cal-whead" onClick={() => onPick(d)}>
              <span className="dw">{['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'][weekday(d)]}</span>
              <span className="cal-num">{Number(d.slice(8))}</span>
            </div>
            {x.hol.map((h) => <span key={h.name} className="cal-pill soft" style={cv(HOL)} title={h.name}><Flag size={12} /><span className="txt">{h.name}</span></span>)}
            {vacBy.map((v) => <span key={v.id} className="cal-pill soft" style={cv(s.color(v.user_id))}><TreePalm size={12} /><span className="txt">{s.name(v.user_id)}{v.half_day ? ' · ½' : ''}</span></span>)}
            {x.office.map((o) => <span key={o.id} className="cal-pill ghost" style={cv(s.color(o.user_id))}>{o.kind === 'viaje' ? <Plane size={12} /> : <Building2 size={12} />}<span className="txt">{s.name(o.user_id)}</span></span>)}
            {x.occ.map((o) => {
              const l = look(o)
              return (
                <button key={o.key} type="button" className={`cal-wev ${l.solid ? 'solid' : ''}`} style={cv(l.color)} onClick={() => onOcc(o)}>
                  <span className="t">{l.solid ? (o.startDay !== o.endDay ? `${fmt(o.startDay, 'd MMM')} – ${fmt(o.endDay, 'd MMM')}` : 'Todo el día') : `${timeOf(o)}${o.end ? ` – ${fmt(o.end, 'HH:mm')}` : ''}`}</span>
                  <span className="n">{o.ev.is_secret && <Gift size={11} />} {o.ev.title}</span>
                </button>
              )
            })}
            {x.chores.map((c) => <Link key={c.id} to="/casa/tareas" className="cal-pill ghost" style={cv(LIM)}><Sparkles size={12} /><span className="txt">{c.title}</span></Link>)}
            <div className="cal-wempty" onClick={() => onNew(d)} title="Añadir evento" />
          </div>
        )
      })}
    </div>
  )
}

/* ───────── Agenda ───────── */
type VacPeriod = { user_id: string; from: string; to: string; n: number }
function vacPeriodsIn(vac: VacationDay[], holidays: Holiday[], people: { id: string; region: Region }[], from: string, to: string, on: boolean) {
  const map = new Map<string, VacPeriod[]>()
  if (!on) return map
  for (const p of people) {
    const hol = holidaySet(holidays, p.region)
    for (const g of periods(vac.filter((v) => v.user_id === p.id), hol)) {
      const a = g[0].date, b = g[g.length - 1].date
      if (b < from || a > to) continue
      const key = a < from ? from : a
      const list = map.get(key) ?? []
      list.push({ user_id: p.id, from: a, to: b, n: g.reduce((t, v) => t + (v.half_day ? 0.5 : 1), 0) })
      map.set(key, list)
    }
  }
  return map
}

function AgendaView({ from, to, today, dayOf, onOcc, more, onNew, vacPeriods }: {
  from: string; to: string; today: string; dayOf: (d: string) => DayInfo; onOcc: (o: Occ) => void; more: () => void; onNew: () => void; vacPeriods: Map<string, VacPeriod[]>
}) {
  const s = useSession()
  const rows = range(from, to).filter((d) => { const x = dayOf(d); return x.occ.length || x.hol.length || x.chores.length || vacPeriods.has(d) })
  if (!rows.length) return <Card><Empty icon={CalendarDays} title="Nada a la vista" text="No hay nada en los próximos días con las capas que tienes encendidas." action={<Button variant="primary" icon={CalendarPlus} onClick={onNew}>Nuevo evento</Button>} /></Card>
  let lastMonth = ''
  return (
    <div className="cal-agenda">
      {rows.map((d) => {
        const x = dayOf(d)
        const m = d.slice(0, 7)
        const head = m !== lastMonth ? <div className="cal-agmonth">{fmt(d, 'MMMM yyyy')}</div> : null
        lastMonth = m
        return (
          <div key={d}>
            {head}
            <div className={`cal-agday ${d === today ? 'today' : ''} ${x.hol.length ? 'hol' : ''}`}>
              <div className="cal-agdate"><span className="n">{Number(d.slice(8))}</span><span className="w">{d === today ? 'Hoy' : fmt(d, 'EEE')}</span></div>
              <div className="cal-agbody">
                {x.hol.map((h) => <div key={h.name} className="cal-note" style={cv(HOL)}><Flag size={15} /><span className="ellipsis">{h.name}</span><span className="tag">{h.label}</span></div>)}
                {(vacPeriods.get(d) ?? []).map((p) => (
                  <div key={p.user_id} className="cal-note" style={cv(s.color(p.user_id))}><TreePalm size={15} />
                    <span className="ellipsis">Vacaciones de {s.name(p.user_id)}</span>
                    <span className="tag">{p.from === p.to ? fmt(p.from, 'd MMM') : `${fmt(p.from, 'd MMM')} – ${fmt(p.to, 'd MMM')}`}</span>
                  </div>
                ))}
                {x.occ.map((o) => <EventRow key={o.key} o={o} onClick={() => onOcc(o)} />)}
                {x.chores.map((c) => <ChoreRow key={c.id} c={c} />)}
                {x.office.length > 0 && (
                  <div className="tiny faint row" style={{ paddingLeft: 8 }}><Building2 size={12} />{x.office.map((o) => `${s.name(o.user_id)}${o.kind === 'viaje' ? ' (de viaje)' : ''}`).join(' · ')}</div>
                )}
              </div>
            </div>
          </div>
        )
      })}
      <div className="cal-agfoot"><Button variant="ghost" onClick={more}>Ver más adelante</Button></div>
    </div>
  )
}

/* ───────── Filas ───────── */
function EventRow({ o, onClick }: { o: Occ; onClick: () => void }) {
  const s = useSession()
  const owner = eventOwner(o.ev)
  const multi = o.startDay !== o.endDay
  const Icon = catIcon(useCatIcon(o.ev.category_id))
  return (
    <button type="button" className="cal-item" style={cv(s.color(owner))} onClick={onClick}>
      <span className="bar" />
      <span className="when">
        {o.ev.all_day || multi ? (multi ? <>{fmt(o.startDay, 'd MMM')}<small>{fmt(o.endDay, 'd MMM')}</small></> : 'Todo el día') : <>{fmt(o.start, 'HH:mm')}{o.end && <small>{fmt(o.end, 'HH:mm')}</small>}</>}
      </span>
      <span className="body">
        <span className="ttl"><Icon size={14} style={{ color: 'var(--text-3)', flexShrink: 0 }} /><span>{o.ev.title}</span>{o.ev.is_secret && <Gift size={13} style={{ color: 'var(--accent)', flexShrink: 0 }} />}</span>
        <span className="meta">
          <span><Avatar id={owner} size={16} />{o.ev.scope === 'compartido' ? 'Los dos' : s.name(owner)}</span>
          {o.ev.location && <span><MapPin size={12} />{o.ev.location}</span>}
          {o.ev.recurrence && <span><Repeat size={12} /></span>}
          {o.ev.story && <Badge tone="primary">Recuerdo</Badge>}
        </span>
      </span>
    </button>
  )
}
function useCatIcon(id: string | null) { return useContext(CatsCtx).find((c) => c.id === id)?.icon }

function ChoreRow({ c }: { c: Chore }) {
  const s = useSession()
  return (
    <Link to="/casa/tareas" className="cal-note" style={cv(LIM)}>
      <Sparkles size={15} /><span className="ellipsis">{c.title}</span>
      <span className="tag">{c.assigned_to ? s.name(c.assigned_to) : 'Limpieza'}</span>
    </Link>
  )
}

/* ───────── Panel del día ───────── */
function DayPanel({ day, info, today, onOcc, onNew }: { day: string; info: DayInfo; today: string; onOcc: (o: Occ) => void; onNew: () => void }) {
  const s = useSession()
  const vacBy = groupVac(info.vac)
  const empty = !info.occ.length && !info.hol.length && !vacBy.length && !info.office.length && !info.chores.length
  return (
    <Card className="cal-day">
      <div className="cal-day-head">
        <div className="row" style={{ gap: 12 }}>
          <span className="big" style={day === today ? { color: 'var(--primary)' } : info.hol.length ? { color: 'var(--danger)' } : undefined}>{Number(day.slice(8))}</span>
          <div className="stack-sm" style={{ gap: 0 }}>
            <span className="wd">{cap(fmt(day, 'EEEE'))}</span>
            <span className="mo">{day === today ? 'Hoy · ' : ''}{fmt(day, 'MMMM yyyy')}</span>
          </div>
        </div>
        <IconButton icon={Plus} label="Añadir evento" variant="outline" onClick={onNew} />
      </div>
      {empty ? (
        <Empty icon={CalendarDays} title="Día libre" action={<Button size="sm" icon={Plus} onClick={onNew}>Añadir evento</Button>} />
      ) : (
        <>
          {(info.hol.length > 0 || vacBy.length > 0 || info.office.length > 0) && (
            <div className="cal-notes">
              {info.hol.map((h) => <div key={h.name} className="cal-note" style={cv(HOL)}><Flag size={15} /><span className="ellipsis">{h.name}</span><span className="tag">{h.label}</span></div>)}
              {vacBy.map((v) => <div key={v.id} className="cal-note" style={cv(s.color(v.user_id))}><TreePalm size={15} /><span className="ellipsis">{s.name(v.user_id)} de vacaciones{v.half_day ? ' (medio día)' : ''}</span>{v.status === 'solicitada' && <span className="tag">Solicitada</span>}</div>)}
              {info.office.map((o) => <div key={o.id} className="cal-note" style={cv(s.color(o.user_id))}>{o.kind === 'viaje' ? <Plane size={15} /> : <Building2 size={15} />}<span className="ellipsis">{s.name(o.user_id)} {o.kind === 'viaje' ? 'de viaje' : 'en la oficina'}</span></div>)}
            </div>
          )}
          {info.occ.length > 0 && <div className="cal-items">{info.occ.map((o) => <EventRow key={o.key} o={o} onClick={() => onOcc(o)} />)}</div>}
          {info.chores.length > 0 && <div className="cal-notes">{info.chores.map((c) => <ChoreRow key={c.id} c={c} />)}</div>}
        </>
      )}
    </Card>
  )
}

