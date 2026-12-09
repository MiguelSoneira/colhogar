import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Check, X, CalendarDays, MapPin, Wallet, PartyPopper, Sparkles, CalendarCheck } from 'lucide-react'
import { useList } from '../../lib/api'
import { useSession } from '../../lib/session'
import type { Memory } from '../../lib/types'
import { eur0, fecha, cuando, daysUntil } from '../../lib/format'
import { Page, Button, Fab, Segmented, Badge, Avatar, Empty, Loading } from '../../ui'
import { TABS, cat, Cover, useFotos, useIdParam } from './shared'
import { MemoryForm } from './MemoryForm'
import { MemoryFicha, HechoSheet, PLAN_STATUS, aceptarPlan, descartarPlan } from './MemoryFicha'

export default function Planes() {
  const s = useSession()
  const navigate = useNavigate()
  const { data: todos, loading } = useList('memories', { order: [['created_at', 'desc']] })
  const { portada } = useFotos()
  const { id, open, close } = useIdParam()
  const [vista, setVista] = useState<'abiertos' | 'descartados'>('abiertos')
  const [form, setForm] = useState<{ item?: Memory } | null>(null)
  const [hecho, setHecho] = useState<Memory | null>(null)

  const planes = todos.filter((m) => m.kind === 'propuesta')
  const paraMi = planes.filter((m) => m.status === 'pendiente' && m.created_by !== s.uid)
  const abiertos = planes.filter((m) => m.status === 'pendiente' || m.status === 'aceptada')
  const descartados = planes.filter((m) => m.status === 'descartada')

  const lista = useMemo(() => {
    const src = vista === 'abiertos' ? abiertos : descartados
    const peso = (m: Memory) => (m.status === 'aceptada' ? 0 : 1)
    return [...src].sort((a, b) => peso(a) - peso(b) || (a.date && b.date ? a.date.localeCompare(b.date) : a.date ? -1 : b.date ? 1 : b.created_at.localeCompare(a.created_at)))
  }, [vista, abiertos, descartados])

  // ?id= de un plan que ya es recuerdo: a su sitio
  const abierto = id ? todos.find((m) => m.id === id) : undefined
  useEffect(() => { if (abierto?.kind === 'recuerdo') navigate(`/ocio/recuerdos?id=${abierto.id}`, { replace: true }) }, [abierto, navigate])

  const proximo = abiertos.filter((m) => m.status === 'aceptada' && m.date && daysUntil(m.date) >= 0).sort((a, b) => a.date!.localeCompare(b.date!))[0]

  return (
    <Page title="Ocio y recuerdos" tabs={TABS}
      actions={<Button variant="primary" icon={Plus} className="hide-mobile" onClick={() => setForm({})}>Proponer plan</Button>}>

      {paraMi.map((m) => {
        const c = cat(m.category)
        return (
          <div key={m.id} className="oc-banner">
            <span className="oc-plan-emoji" style={{ cursor: 'pointer' }} onClick={() => open(m.id)}>{c.emoji}</span>
            <div className="oc-banner-body">
              <div className="oc-banner-title">{s.name(m.created_by)} te propone <em>{m.title}</em></div>
              <div className="oc-meta">
                {m.date && <span><CalendarDays size={14} />{fecha(m.date)}</span>}
                {m.location && <span><MapPin size={14} />{m.location}</span>}
                {m.cost != null && <span><Wallet size={14} />{eur0(m.cost)}</span>}
              </div>
              <div className="oc-actions">
                <Button variant="primary" size="sm" icon={Check} onClick={() => aceptarPlan(m, open)}>Aceptar</Button>
                <Button variant="outline" size="sm" onClick={() => open(m.id)}>Ver detalles</Button>
                <Button variant="ghost" size="sm" icon={X} onClick={() => descartarPlan(m)}>Descartar</Button>
              </div>
            </div>
          </div>
        )
      })}

      <div className="between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <Segmented value={vista} onChange={setVista} options={[
          { value: 'abiertos', label: <>En marcha<span className="oc-count">{abiertos.length}</span></> },
          { value: 'descartados', label: <>Descartados<span className="oc-count">{descartados.length}</span></> },
        ]} />
        {proximo && <span className="small muted row" style={{ gap: 6 }}><CalendarCheck size={16} style={{ color: 'var(--primary)' }} />Próximo: <b style={{ color: 'var(--text)' }}>{proximo.title}</b>, {cuando(proximo.date!)}</span>}
      </div>

      {loading ? <Loading /> : lista.length === 0 ? (
        vista === 'abiertos'
          ? <Empty icon={Sparkles} title="Ningún plan en marcha" text="Una escapada, un restaurante, un concierto…" action={<Button variant="primary" icon={Plus} onClick={() => setForm({})}>Proponer plan</Button>} />
          : <Empty icon={Sparkles} title="Nada descartado" />
      ) : (
        <div className="oc-plans">
          {lista.map((m) => {
            const c = cat(m.category)
            const st = PLAN_STATUS[m.status]
            const mio = m.created_by === s.uid
            return (
              <div key={m.id} className={`oc-plan ${m.status === 'descartada' ? 'off' : ''}`} onClick={() => open(m.id)}>
                <Cover m={m} foto={portada(m.id)} variant="band" />
                <div className="oc-plan-body">
                  <div className="between">
                    <span className="tiny strong" style={{ color: c.color }}>{c.emoji} {m.category ?? 'Plan'}</span>
                    <Badge tone={st.tone}>{m.status === 'pendiente' && mio ? `Esperando a ${s.partner?.display_name ?? 'tu pareja'}` : st.label}</Badge>
                  </div>
                  <h3>{m.title}</h3>
                  {m.description && <div className="oc-desc">{m.description}</div>}
                  <div className="oc-meta">
                    {m.date && <span><CalendarDays size={14} />{fecha(m.date)}{daysUntil(m.date) >= 0 && daysUntil(m.date) <= 30 ? ` · ${cuando(m.date)}` : ''}</span>}
                    {m.location && <span><MapPin size={14} />{m.location}</span>}
                    {m.cost != null && <span><Wallet size={14} />{eur0(m.cost)}</span>}
                  </div>
                  <div className="oc-plan-foot">
                    <span className="row tiny muted" style={{ gap: 6 }}><Avatar id={m.created_by} size={20} />{mio ? 'Tuyo' : s.name(m.created_by)}</span>
                    {m.status !== 'descartada' && (
                      m.status === 'pendiente' && !mio
                        ? <span className="row" style={{ gap: 6 }} onClick={(e) => e.stopPropagation()}>
                            <Button size="sm" variant="ghost" icon={X} onClick={() => descartarPlan(m)}>No</Button>
                            <Button size="sm" variant="primary" icon={Check} onClick={() => aceptarPlan(m, open)}>Aceptar</Button>
                          </span>
                        : <span onClick={(e) => e.stopPropagation()}>
                            <Button size="sm" variant={m.status === 'aceptada' ? 'accent' : 'outline'} icon={PartyPopper} onClick={() => setHecho(m)}>¡Lo hicimos!</Button>
                          </span>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div className="only-mobile"><Fab icon={Plus} label="Proponer plan" onClick={() => setForm({})} /></div>
      <MemoryForm open={!!form} onClose={() => setForm(null)} kind="propuesta" item={form?.item} onSaved={(nid, nuevo) => nuevo && open(nid)} />
      {abierto && abierto.kind === 'propuesta' && !form && (
        <MemoryFicha m={abierto} foto={portada(abierto.id)} onClose={close} onEdit={() => setForm({ item: abierto })} onOpen={open} />
      )}
      <HechoSheet m={hecho} onClose={() => setHecho(null)} />
    </Page>
  )
}
