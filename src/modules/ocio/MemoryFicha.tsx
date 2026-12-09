import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, X, Trash2, Pencil, CalendarPlus, CalendarDays, MapPin, Wallet, Link2, PartyPopper, RotateCcw, Calendar } from 'lucide-react'
import { api } from '../../lib/api'
import { useSession } from '../../lib/session'
import type { Attachment, Memory } from '../../lib/types'
import { eur, fechaLarga, fechaA, hace, todayStr, cap, daysUntil } from '../../lib/format'
import { Sheet, Button, Field, Input, Badge, Avatar, Stars, Attachments, intenta, confirmar, toast } from '../../ui'
import { cat, Cover, eventoCompartido, enlaceCalendario, borrarMemoria } from './shared'

export const PLAN_STATUS: Record<Memory['status'], { label: string; tone: 'ok' | 'warn' | 'bad' | 'info' | 'primary' }> = {
  pendiente: { label: 'Pendiente', tone: 'warn' },
  aceptada: { label: 'Aceptado', tone: 'ok' },
  hecha: { label: 'Hecho', tone: 'primary' },
  descartada: { label: 'Descartado', tone: 'bad' },
}

/** Pone un plan en el calendario y guarda el enlace. */
export async function planAlCalendario(m: Memory) {
  if (!m.date) return
  const c = cat(m.category)
  await intenta(async () => {
    const ev = await eventoCompartido({ title: `${c.emoji} ${m.title}`, date: m.date!, location: m.location, description: m.description })
    await api.update('memories', m.id, { event_id: ev.id })
  }, 'En el calendario')
}

/** Aceptar un plan de la pareja y, si tiene fecha, ofrecer llevarlo al calendario. */
export async function aceptarPlan(m: Memory, abrir: (id: string) => void) {
  const ok = await intenta(() => api.update('memories', m.id, { status: 'aceptada' }))
  if (!ok) return
  if (m.date && !m.event_id) {
    if (await confirmar('¡Plan aceptado! ¿Lo ponemos en el calendario?', { detail: `${cap(fechaLarga(m.date))}, como evento compartido.`, ok: 'Ponerlo' })) await planAlCalendario(m)
    else toast('Plan aceptado')
  } else {
    toast(m.date ? 'Plan aceptado' : 'Plan aceptado. Ponle fecha para el calendario')
    if (!m.date) abrir(m.id)
  }
}
export const descartarPlan = (m: Memory) => intenta(() => api.update('memories', m.id, { status: 'descartada' }), 'Plan descartado')

/** «¡Lo hicimos!»: pide la fecha real y lo convierte en recuerdo. */
export function HechoSheet({ m, onClose }: { m: Memory | null; onClose: () => void }) {
  const navigate = useNavigate()
  const [d, setD] = useState(todayStr())
  useEffect(() => { if (m) setD(m.date && daysUntil(m.date) <= 0 ? m.date : todayStr()) }, [m])
  if (!m) return null
  async function hecho() {
    const ok = await intenta(() => api.update('memories', m!.id, { kind: 'recuerdo', status: 'hecha', date: d || todayStr() }))
    if (!ok) return
    toast('¡A los recuerdos!')
    onClose()
    navigate(`/ocio/recuerdos?id=${m!.id}`)
  }
  return (
    <Sheet open onClose={onClose} title="¡Lo hicimos!"
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" icon={PartyPopper} onClick={hecho}>Guardar como recuerdo</Button></>}>
      <div className="row" style={{ gap: 12 }}>
        <span className="oc-plan-emoji" style={{ background: 'var(--surface-2)' }}>{cat(m.category).emoji}</span>
        <div><div className="strong">{m.title}</div>{m.location && <div className="small muted">{m.location}</div>}</div>
      </div>
      <Field label="¿Qué día fue?"><Input type="date" value={d} max={todayStr()} onChange={(e) => setD(e.target.value)} /></Field>
    </Sheet>
  )
}

export function MemoryFicha({ m, foto, onClose, onEdit, onOpen }: {
  m: Memory; foto?: Attachment; onClose: () => void; onEdit: () => void; onOpen: (id: string) => void
}) {
  const s = useSession()
  const navigate = useNavigate()
  const [hecho, setHecho] = useState<Memory | null>(null)
  const [fechaEv, setFechaEv] = useState<string | null>(null)
  const esPlan = m.kind === 'propuesta'
  const c = cat(m.category)
  const paraMi = esPlan && m.status === 'pendiente' && m.created_by !== s.uid

  useEffect(() => {
    let ok = true
    setFechaEv(null)
    if (m.event_id) api.get('events', m.event_id).then((e) => ok && setFechaEv(e ? e.start_at : null)).catch(() => undefined)
    return () => { ok = false }
  }, [m.event_id])

  async function borrar() {
    if (!(await confirmar(`¿Borrar «${m.title}»?`, { detail: esPlan ? 'Se borra el plan y sus fotos.' : 'Se borran también sus fotos, audios y archivos.', danger: true }))) return
    const ok = await intenta(() => borrarMemoria(m))
    if (ok !== undefined) { toast('Borrado'); onClose() }
  }

  const irCalendario = () => navigate(enlaceCalendario(fechaEv ? fechaEv.slice(0, 10) : m.date))

  return (
    <Sheet open onClose={onClose} wide title={esPlan ? 'Plan' : 'Recuerdo'}
      footer={<>
        <Button variant="ghost" icon={Trash2} onClick={borrar} style={{ marginRight: 'auto', color: 'var(--danger)' }}>Borrar</Button>
        <Button icon={Pencil} onClick={onEdit}>Editar</Button>
      </>}>
      <Cover m={m} foto={foto} variant="hero" />

      <div className="stack-sm">
        <div className="row-wrap" style={{ gap: 6 }}>
          <Badge color={c.color}>{c.emoji} {m.category ?? 'Sin categoría'}</Badge>
          {esPlan && <Badge tone={PLAN_STATUS[m.status].tone}>{PLAN_STATUS[m.status].label}</Badge>}
        </div>
        <h2 style={{ fontSize: '1.45rem' }}>{m.title}</h2>
        {!esPlan && <Stars value={m.rating} size={24} onChange={(v) => intenta(() => api.update('memories', m.id, { rating: m.rating === v ? null : v }))} />}
        <div className="oc-meta" style={{ fontSize: '.9rem' }}>
          {m.date && <span><CalendarDays size={15} />{cap(fechaLarga(m.date))}{esPlan ? '' : ` de ${m.date.slice(0, 4)}`}</span>}
          {m.location && <span><MapPin size={15} /><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(m.location)}`} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>{m.location}</a></span>}
          {m.cost != null && <span><Wallet size={15} />{eur(m.cost)}{esPlan ? ' aprox.' : ''}</span>}
          {m.url && <span><Link2 size={15} /><a href={m.url} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>{(() => { try { return new URL(m.url).hostname.replace(/^www\./, '') } catch { return 'Enlace' } })()}</a></span>}
        </div>
        <div className="row tiny muted" style={{ gap: 6 }}>
          <Avatar id={m.created_by} size={20} />
          <span>{esPlan ? (m.created_by === s.uid ? 'Lo propusiste tú' : `Lo propuso ${s.name(m.created_by)}`) : (m.created_by === s.uid ? 'Lo apuntaste tú' : `Lo apuntó ${s.name(m.created_by)}`)} {hace(m.created_at)}</span>
        </div>
      </div>

      {paraMi && (
        <div className="oc-banner">
          <div className="oc-banner-body">
            <div className="oc-banner-title">{s.name(m.created_by)} te lo propone. ¿Os apetece?</div>
            <div className="oc-actions">
              <Button variant="primary" size="sm" icon={Check} onClick={() => aceptarPlan(m, onOpen)}>Aceptar</Button>
              <Button variant="ghost" size="sm" icon={X} onClick={() => descartarPlan(m)}>Descartar</Button>
            </div>
          </div>
        </div>
      )}

      {esPlan && m.status !== 'descartada' && (
        <div className="row-wrap">
          <Button variant="primary" icon={PartyPopper} onClick={() => setHecho(m)}>¡Lo hicimos!</Button>
          {m.event_id
            ? <Button variant="outline" icon={Calendar} onClick={irCalendario}>Ver en el calendario</Button>
            : m.date
              ? <Button variant="outline" icon={CalendarPlus} onClick={() => planAlCalendario(m)}>Ponerlo en el calendario</Button>
              : <Button variant="ghost" icon={CalendarPlus} onClick={onEdit}>Ponle fecha</Button>}
        </div>
      )}
      {esPlan && m.status === 'descartada' && (
        <div><Button variant="outline" icon={RotateCcw} onClick={() => intenta(() => api.update('memories', m.id, { status: 'pendiente' }), 'Plan recuperado')}>Recuperar el plan</Button></div>
      )}

      <div className="oc-section">
        <h4>{esPlan ? 'Detalles' : 'Cómo fue'}</h4>
        {m.description
          ? <p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.65, color: 'var(--text-2)' }}>{m.description}</p>
          : <Button variant="ghost" icon={Pencil} onClick={onEdit} style={{ alignSelf: 'flex-start' }}>{esPlan ? 'Añadir detalles' : 'Contad cómo fue'}</Button>}
      </div>

      {!esPlan && m.event_id && (
        <div className="row small muted" style={{ gap: 8 }}>
          <Calendar size={16} /><span>Estaba en el calendario{fechaEv ? ` el ${fechaA(fechaEv)}` : ''}.</span>
          <Button size="sm" variant="ghost" onClick={irCalendario}>Ver</Button>
        </div>
      )}

      <div className="oc-section">
        <h4>{esPlan ? 'Fotos de referencia' : 'Fotos, notas de voz y archivos'}</h4>
        <Attachments entityType="recuerdo" entityId={m.id} allow={esPlan ? ['foto', 'archivo'] : ['foto', 'audio', 'archivo']} />
      </div>

      <HechoSheet m={hecho} onClose={() => setHecho(null)} />
    </Sheet>
  )
}
