// Formulario de evento, ficha con «El recuerdo», y gestión de categorías y festivos propios.
import { useEffect, useState, type CSSProperties } from 'react'
import { Bell, BookHeart, CalendarDays, Clock, Flag, Gift, Lock, MapPin, Pencil, Plus, Repeat, Tags, Trash2, Users } from 'lucide-react'
import { api } from '../../lib/api'
import { useSession } from '../../lib/session'
import { cap, fechaA, fechaLarga, fmt, todayStr } from '../../lib/format'
import type { CalEvent, EventCategory, Holiday } from '../../lib/types'
import { Attachments, Avatar, Badge, Button, Empty, IconButton, Field, Input, Select, Segmented, Sheet, Switch, Textarea, confirmar, intenta, toast } from '../../ui'
import { CAT_COLORS, CAT_ICONS, RECURRENCE, REGION_NAME, appliesTo, catIcon, eventOwner, isoDay, isoTime, recurrenceLabel, toIso, type Region } from './shared'

const cv = (c: string) => ({ '--c': c }) as CSSProperties

const AVISOS = [
  { value: '', label: 'Sin aviso' }, { value: '0', label: 'El mismo día' }, { value: '1', label: '1 día antes' }, { value: '2', label: '2 días antes' },
  { value: '3', label: '3 días antes' }, { value: '7', label: '1 semana antes' }, { value: '14', label: '2 semanas antes' }, { value: '30', label: '1 mes antes' },
]

/* ───────── Formulario ───────── */
type Para = 'yo' | 'pareja' | 'compartido'
export function EventForm({ open, onClose, ev, date, cats, onSaved }: {
  open: boolean; onClose: () => void; ev?: CalEvent | null; date?: string; cats: EventCategory[]; onSaved?: (e: CalEvent) => void
}) {
  const s = useSession()
  const [title, setTitle] = useState('')
  const [para, setPara] = useState<Para>('yo')
  const [secret, setSecret] = useState(false)
  const [cat, setCat] = useState<string | null>(null)
  const [allDay, setAllDay] = useState(false)
  const [d1, setD1] = useState(todayStr())
  const [t1, setT1] = useState('10:00')
  const [d2, setD2] = useState(todayStr())
  const [t2, setT2] = useState('11:00')
  const [loc, setLoc] = useState('')
  const [rec, setRec] = useState<'' | 'anual' | 'mensual' | 'semanal'>('')
  const [aviso, setAviso] = useState('')
  const [desc, setDesc] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    if (ev) {
      setTitle(ev.title)
      setPara(ev.scope === 'compartido' ? 'compartido' : ev.owner_id === s.uid ? 'yo' : 'pareja')
      setSecret(ev.is_secret); setCat(ev.category_id); setAllDay(ev.all_day)
      setD1(isoDay(ev.start_at)); setT1(ev.all_day ? '10:00' : isoTime(ev.start_at))
      setD2(ev.end_at ? isoDay(ev.end_at) : isoDay(ev.start_at))
      setT2(ev.end_at && !ev.all_day ? isoTime(ev.end_at) : ev.all_day ? '11:00' : isoTime(new Date(new Date(ev.start_at).getTime() + 3600e3).toISOString()))
      setLoc(ev.location ?? ''); setRec(ev.recurrence ?? ''); setAviso(ev.remind_days_before == null ? '' : String(ev.remind_days_before)); setDesc(ev.description ?? '')
    } else {
      const d = date ?? todayStr()
      setTitle(''); setPara('yo'); setSecret(false); setCat(null); setAllDay(false)
      setD1(d); setT1('10:00'); setD2(d); setT2('11:00'); setLoc(''); setRec(''); setAviso(''); setDesc('')
    }
  }, [open, ev, date, s.uid])

  const pickCat = (c: EventCategory | null) => {
    setCat(c?.id ?? null)
    if (!c || ev) return
    const n = c.name.toLowerCase()
    if (n.includes('cumple') || n.includes('aniversario')) { setRec('anual'); setAllDay(true); if (!aviso) setAviso('7') }
  }
  const changeD1 = (v: string) => { if (d2 < v || d2 === d1) setD2(v); setD1(v) }

  const save = async () => {
    if (!title.trim()) { toast('Ponle un título', 'error'); return }
    const start = toIso(d1, allDay ? null : t1)
    const endDate = d2 < d1 ? d1 : d2
    let end: string | null = allDay ? (endDate > d1 ? toIso(endDate, null) : null) : toIso(endDate, t2)
    if (end && end < start) { toast('El final va antes del inicio', 'error'); return }
    if (end === start) end = null
    const owner = secret ? s.uid : para === 'compartido' ? null : para === 'yo' ? s.uid : s.partner?.id ?? s.uid
    const row: Partial<CalEvent> = {
      title: title.trim(), scope: secret || para !== 'compartido' ? 'personal' : 'compartido', owner_id: owner, is_secret: secret,
      category_id: cat, all_day: allDay, start_at: start, end_at: end, location: loc.trim() || null, recurrence: rec || null,
      remind_days_before: aviso === '' ? null : Number(aviso), description: desc.trim() || null,
    }
    setBusy(true)
    const r = await intenta(() => (ev ? api.update('events', ev.id, row) : api.insert('events', row)), ev ? 'Evento guardado' : 'Evento creado')
    setBusy(false)
    if (r) { onSaved?.(r); onClose() }
  }

  const paraOpts: { value: Para; label: string }[] = [
    { value: 'yo', label: 'Para mí' },
    ...(s.partner ? [{ value: 'pareja' as Para, label: `Para ${s.partner.display_name}` }] : []),
    { value: 'compartido', label: 'Compartido' },
  ]

  return (
    <Sheet open={open} onClose={onClose} title={ev ? 'Editar evento' : 'Nuevo evento'}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={save} loading={busy}>{ev ? 'Guardar' : 'Crear evento'}</Button></>}>
      <Field label="Título">
        <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Cena con Ana y Luis" onKeyDown={(e) => e.key === 'Enter' && save()} />
      </Field>

      {!secret && (
        <Field label="Para quién">
          <Segmented value={para} onChange={setPara} options={paraOpts} />
        </Field>
      )}
      <div className={secret ? 'cal-secret' : ''}>
        {secret && <Gift size={18} />}
        <Switch on={secret} onChange={setSecret} label={secret ? <span><b>Sorpresa.</b> <span className="muted">Solo lo ves tú.</span></span> : 'Es una sorpresa'} />
      </div>

      <Field label="Categoría">
        <div className="cal-cats">
          {cats.map((c) => {
            const I = catIcon(c.icon)
            return <button type="button" key={c.id} className={`cal-cat ${cat === c.id ? 'on' : ''}`} style={cv(c.color)} onClick={() => pickCat(cat === c.id ? null : c)}><I size={15} />{c.name}</button>
          })}
        </div>
      </Field>

      <Switch on={allDay} onChange={setAllDay} label="Todo el día" />
      <div className="form-grid">
        <Field label={allDay ? 'Desde' : 'Empieza'}>
          <div className="row"><Input type="date" value={d1} onChange={(e) => e.target.value && changeD1(e.target.value)} />{!allDay && <Input type="time" value={t1} onChange={(e) => setT1(e.target.value)} style={{ maxWidth: 112 }} />}</div>
        </Field>
        <Field label={allDay ? 'Hasta' : 'Termina'}>
          <div className="row"><Input type="date" value={d2} min={d1} onChange={(e) => e.target.value && setD2(e.target.value)} />{!allDay && <Input type="time" value={t2} onChange={(e) => setT2(e.target.value)} style={{ maxWidth: 112 }} />}</div>
        </Field>
      </div>

      <Field label="Lugar"><Input icon={MapPin} value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="Opcional" /></Field>
      <div className="form-grid">
        <Field label="Se repite"><Select value={rec} onChange={(e) => setRec(e.target.value as typeof rec)} options={RECURRENCE} /></Field>
        <Field label="Avisar"><Select value={aviso} onChange={(e) => setAviso(e.target.value)} options={AVISOS} /></Field>
      </div>
      <Field label="Notas"><Textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Opcional" rows={3} /></Field>
    </Sheet>
  )
}

/* ───────── Ficha ───────── */
export function cuandoTexto(ev: CalEvent, day: string) {
  const s = new Date(ev.start_at)
  const e = ev.end_at ? new Date(ev.end_at) : null
  const shift = new Date(day + 'T00:00:00').getTime() - new Date(isoDay(ev.start_at) + 'T00:00:00').getTime()
  const sd = new Date(s.getTime() + shift)
  const ed = e ? new Date(e.getTime() + shift) : null
  const sameDay = !ed || isoDay(ed.toISOString()) === isoDay(sd.toISOString())
  if (ev.all_day) return sameDay ? cap(fechaLarga(sd)) : `${cap(fmt(sd, "EEEE d 'de' MMMM"))} – ${fmt(ed!, "EEEE d 'de' MMMM")}`
  if (sameDay) return `${cap(fechaLarga(sd))} · ${fmt(sd, 'HH:mm')}${ed ? ` – ${fmt(ed, 'HH:mm')}` : ''}`
  return `${cap(fmt(sd, "EEE d MMM, HH:mm"))} – ${fmt(ed!, "EEE d MMM, HH:mm")}`
}

export function EventFicha({ ev, day, cats, onClose, onEdit }: { ev: CalEvent | null; day: string; cats: EventCategory[]; onClose: () => void; onEdit: () => void }) {
  const s = useSession()
  const [story, setStory] = useState('')
  useEffect(() => { setStory(ev?.story ?? '') }, [ev?.id, ev?.story])
  if (!ev) return null
  const cat = cats.find((c) => c.id === ev.category_id)
  const owner = eventOwner(ev)
  const color = s.color(owner)
  const I = catIcon(cat?.icon)
  const years = ev.recurrence === 'anual' ? Number(day.slice(0, 4)) - Number(isoDay(ev.start_at).slice(0, 4)) : 0
  const past = day <= todayStr()
  const del = async () => {
    const ok = await confirmar(ev.recurrence ? '¿Borrar este evento y todas sus repeticiones?' : '¿Borrar este evento?', { detail: 'Se borran también sus fotos y notas.', danger: true })
    if (!ok) return
    if (await intenta(() => api.remove('events', ev.id), 'Evento borrado') !== undefined) onClose()
  }
  return (
    <Sheet open onClose={onClose} title="Evento"
      footer={<><Button variant="danger" icon={Trash2} onClick={del}>Borrar</Button><span className="grow" /><Button variant="primary" icon={Pencil} onClick={onEdit}>Editar</Button></>}>
      <div className="cal-hero" style={cv(cat?.color ?? color)}>
        <span className="ico"><I size={26} /></span>
        <div className="stack-sm grow">
          <h2>{ev.title}</h2>
          <div className="row-wrap">
            {cat && <Badge color={cat.color}>{cat.name}</Badge>}
            {ev.is_secret && <Badge tone="warn"><Lock size={12} /> Sorpresa</Badge>}
            {years > 0 && <Badge tone="primary">{cat?.name.toLowerCase().includes('cumple') ? `Cumple ${years}` : `${years} ${years === 1 ? 'año' : 'años'}`}</Badge>}
          </div>
        </div>
      </div>
      <div className="cal-facts">
        <div className="cal-fact"><Clock size={18} /><span>{cuandoTexto(ev, day)}</span></div>
        <div className="cal-fact"><Users size={18} /><span className="row"><Avatar id={owner} size={22} />{ev.scope === 'compartido' ? 'Los dos' : `De ${s.name(owner)}`}</span></div>
        {ev.location && <div className="cal-fact"><MapPin size={18} /><span>{ev.location}</span></div>}
        {ev.recurrence && <div className="cal-fact"><Repeat size={18} /><span>{recurrenceLabel(ev.recurrence)} <span className="faint">desde {fechaA(isoDay(ev.start_at))}</span></span></div>}
        {ev.remind_days_before != null && <div className="cal-fact"><Bell size={18} /><span>{ev.remind_days_before === 0 ? 'Aviso el mismo día' : `Aviso ${ev.remind_days_before} ${ev.remind_days_before === 1 ? 'día' : 'días'} antes`}</span></div>}
        {ev.description && <div className="cal-fact"><CalendarDays size={18} /><span style={{ whiteSpace: 'pre-wrap' }}>{ev.description}</span></div>}
      </div>

      <div className="cal-section">
        <h3><BookHeart size={18} />El recuerdo</h3>
        <Textarea value={story} onChange={(e) => setStory(e.target.value)} rows={4} placeholder={past ? '¿Cómo fue?' : 'Cuando pase, cuenta aquí cómo fue'} />
        {story !== (ev.story ?? '') && (
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button size="sm" variant="ghost" onClick={() => setStory(ev.story ?? '')}>Descartar</Button>
            <Button size="sm" variant="primary" onClick={() => intenta(() => api.update('events', ev.id, { story: story.trim() || null }), 'Recuerdo guardado')}>Guardar recuerdo</Button>
          </div>
        )}
        <Attachments entityType="evento" entityId={ev.id} />
      </div>
    </Sheet>
  )
}

/* ───────── Categorías ───────── */
type CatDraft = { id?: string; name: string; color: string; icon: string }
export function CategoriasSheet({ open, onClose, cats }: { open: boolean; onClose: () => void; cats: EventCategory[] }) {
  const [d, setD] = useState<CatDraft | null>(null)
  useEffect(() => { if (!open) setD(null) }, [open])
  const save = async () => {
    if (!d || !d.name.trim()) { toast('Ponle un nombre', 'error'); return }
    const row = { name: d.name.trim(), color: d.color, icon: d.icon }
    const r = await intenta(() => (d.id ? api.update('event_categories', d.id, row) : api.insert('event_categories', { ...row, sort: (cats.at(-1)?.sort ?? 0) + 1 })), 'Categoría guardada')
    if (r) setD(null)
  }
  const del = async () => {
    if (!d?.id) return
    if (!(await confirmar(`¿Borrar «${d.name}»?`, { detail: 'Sus eventos se quedan sin categoría.', danger: true }))) return
    await intenta(async () => { await api.updateWhere('events', [['category_id', 'eq', d.id]], { category_id: null }); await api.remove('event_categories', d.id!) }, 'Categoría borrada')
    setD(null)
  }
  return (
    <Sheet open={open} onClose={onClose} title="Categorías"
      footer={d ? <>{d.id && <Button variant="danger" icon={Trash2} onClick={del}>Borrar</Button>}<span className="grow" /><Button variant="ghost" onClick={() => setD(null)}>Cancelar</Button><Button variant="primary" onClick={save}>Guardar</Button></>
        : <Button variant="primary" icon={Plus} onClick={() => setD({ name: '', color: CAT_COLORS[(cats.length * 5) % CAT_COLORS.length], icon: 'calendar' })}>Nueva categoría</Button>}>
      {d ? (
        <div className="stack" style={cv(d.color)}>
          <Field label="Nombre"><Input autoFocus value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="Conciertos" onKeyDown={(e) => e.key === 'Enter' && save()} /></Field>
          <Field label="Color">
            <div className="cal-swatches">{CAT_COLORS.map((c) => <button type="button" key={c} aria-label={c} className={`cal-swatch ${d.color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setD({ ...d, color: c })} />)}</div>
          </Field>
          <Field label="Icono">
            <div className="cal-icons">{Object.entries(CAT_ICONS).map(([k, I]) => <button type="button" key={k} className={d.icon === k ? 'on' : ''} onClick={() => setD({ ...d, icon: k })} aria-label={k}><I size={18} /></button>)}</div>
          </Field>
        </div>
      ) : cats.length === 0 ? (
        <Empty icon={Tags} title="Sin categorías" text="Crea la primera para dar color a tus eventos." />
      ) : (
        <div className="list">
          {cats.map((c) => {
            const I = catIcon(c.icon)
            return (
              <div key={c.id} className="list-item clickable" onClick={() => setD({ id: c.id, name: c.name, color: c.color, icon: c.icon })}>
                <span className="icon-tile" style={{ width: 36, height: 36, background: `color-mix(in srgb, ${c.color} 16%, transparent)`, color: c.color }}><I size={18} /></span>
                <span className="grow strong">{c.name}</span>
                <Pencil size={15} className="faint" />
              </div>
            )
          })}
        </div>
      )}
    </Sheet>
  )
}

/* ───────── Festivos ───────── */
export function FestivosSheet({ open, onClose, holidays, regions }: { open: boolean; onClose: () => void; holidays: Holiday[]; regions: Region[] }) {
  const [date, setDate] = useState(todayStr())
  const [name, setName] = useState('')
  const today = todayStr()
  const own = holidays.filter((h) => h.scope === 'propio').sort((a, b) => a.date.localeCompare(b.date))
  const uniq = [...new Set(regions)]
  const next = holidays.filter((h) => h.scope !== 'propio' && h.date >= today && uniq.some((r) => appliesTo(h, r))).slice(0, 40)
  const add = async () => {
    if (!name.trim()) { toast('Ponle un nombre', 'error'); return }
    const r = await intenta(() => api.insert('holidays', { date, name: name.trim(), scope: 'propio', confirmed: true, source: null }), 'Festivo añadido')
    if (r) setName('')
  }
  const label = (h: Holiday) => {
    const rs = uniq.filter((r) => appliesTo(h, r))
    return rs.length === uniq.length ? 'Festivo' : `Festivo ${REGION_NAME[rs[0]]}`
  }
  return (
    <Sheet open={open} onClose={onClose} title="Festivos">
      <div className="stack-sm">
        <h3>Añadir un festivo nuestro</h3>
        <div className="row">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ maxWidth: 160 }} />
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Puente de empresa" onKeyDown={(e) => e.key === 'Enter' && add()} />
          <IconButton variant="primary" icon={Plus} label="Añadir" onClick={add} />
        </div>
      </div>
      {own.length > 0 && (
        <div className="stack-sm">
          <h3>Nuestros festivos</h3>
          <div className="list">
            {own.map((h) => (
              <div key={h.id} className="list-item">
                <Flag size={16} style={{ color: 'var(--danger)' }} />
                <span className="grow"><b>{h.name}</b> <span className="muted small">· {fechaA(h.date)}</span></span>
                <IconButton size="sm" icon={Trash2} label="Borrar" onClick={async () => { if (await confirmar(`¿Borrar «${h.name}»?`, { danger: true })) intenta(() => api.remove('holidays', h.id), 'Festivo borrado') }} />
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="stack-sm">
        <h3>Próximos festivos</h3>
        {next.length === 0 ? <p className="muted small">No hay festivos cargados para los próximos meses.</p> : (
          <div className="list">
            {next.map((h) => (
              <div key={h.id} className="list-item">
                <span className="num strong" style={{ width: 62 }}>{fmt(h.date, 'd MMM')}</span>
                <span className="grow">{h.name}{!h.confirmed && <span className="faint small"> · sin confirmar</span>}</span>
                <Badge tone="bad">{label(h)}</Badge>
              </div>
            ))}
          </div>
        )}
      </div>
    </Sheet>
  )
}
