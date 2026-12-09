import { useMemo, useState } from 'react'
import { Plus, Search, Clapperboard, Calendar, Check, Clock, X, Eye, Hourglass } from 'lucide-react'
import { useList } from '../../lib/api'
import { useSession } from '../../lib/session'
import type { MediaItem } from '../../lib/types'
import { fecha } from '../../lib/format'
import { Page, Button, Fab, Input, Select, Segmented, Empty, Loading, Avatar } from '../../ui'
import { TABS, Poster, useIdParam, media, nota, duracion, responder } from './shared'
import { MediaAdd } from './MediaAdd'
import { MediaFicha } from './MediaFicha'

type Seg = 'porver' | 'viendo' | 'propuestas' | 'vistas' | 'descartadas'
type Orden = 'plan' | 'recientes' | 'titulo' | 'anio'

export default function Pelis() {
  const s = useSession()
  const { data: items, loading } = useList('media_items', { order: [['created_at', 'desc']] })
  const { data: ratings } = useList('media_ratings')
  const { id, open, close } = useIdParam()
  const [seg, setSeg] = useState<Seg>('porver')
  const [tipo, setTipo] = useState<'todo' | 'movie' | 'tv'>('todo')
  const [genero, setGenero] = useState('')
  const [q, setQ] = useState('')
  const [orden, setOrden] = useState<Orden>('plan')
  const [adding, setAdding] = useState(false)
  const pareja = s.partner?.display_name ?? 'Tu pareja'

  const paraMi = items.filter((m) => m.status === 'propuesta' && m.added_by !== s.uid && m.partner_response == null)
  const grupos: Record<Seg, MediaItem[]> = useMemo(() => ({
    porver: items.filter((m) => m.status === 'pendiente'),
    viendo: items.filter((m) => m.status === 'viendo'),
    propuestas: items.filter((m) => m.status === 'propuesta' && !(m.added_by !== s.uid && m.partner_response == null)),
    vistas: items.filter((m) => m.status === 'vista'),
    descartadas: items.filter((m) => m.status === 'descartada'),
  }), [items, s.uid])

  const generos = useMemo(() => [...new Set(items.flatMap((m) => m.genres ?? []))].sort((a, b) => a.localeCompare(b, 'es')), [items])
  const notaMedia = (m: MediaItem) => media(ratings.filter((r) => r.media_id === m.id).map((r) => r.rating))

  const lista = useMemo(() => {
    const t = q.trim().toLowerCase()
    const out = grupos[seg].filter((m) =>
      (tipo === 'todo' || m.media_type === tipo) &&
      (!genero || (m.genres ?? []).includes(genero)) &&
      (!t || m.title.toLowerCase().includes(t) || (m.original_title ?? '').toLowerCase().includes(t)))
    const byCreated = (a: MediaItem, b: MediaItem) => b.created_at.localeCompare(a.created_at)
    if (seg === 'vistas') return out.sort((a, b) => (b.watched_on ?? '').localeCompare(a.watched_on ?? '') || byCreated(a, b))
    if (seg !== 'porver') return out.sort(byCreated)
    if (orden === 'titulo') return out.sort((a, b) => a.title.localeCompare(b.title, 'es'))
    if (orden === 'anio') return out.sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
    if (orden === 'recientes') return out.sort(byCreated)
    return out.sort((a, b) => (a.planned_for && b.planned_for ? a.planned_for.localeCompare(b.planned_for) : a.planned_for ? -1 : b.planned_for ? 1 : byCreated(a, b)))
  }, [grupos, seg, tipo, genero, q, orden])

  const abierta = id ? items.find((m) => m.id === id) : undefined
  const count = (k: Seg) => <span className="oc-count">{grupos[k].length}</span>
  const filtrando = !!(q || genero || tipo !== 'todo')

  return (
    <Page title="Ocio y recuerdos" tabs={TABS}
      actions={<Button variant="primary" icon={Plus} className="hide-mobile" onClick={() => setAdding(true)}>Añadir</Button>}>

      {paraMi.map((m) => (
        <div key={m.id} className="oc-banner">
          <Poster item={m} size="sm" onClick={() => open(m.id)} />
          <div className="oc-banner-body">
            <div className="oc-banner-title">{s.name(m.added_by)} te propone ver <em>{m.title}</em></div>
            <div className="row-wrap tiny muted" style={{ gap: 8 }}>
              <span>{m.media_type === 'tv' ? 'Serie' : 'Película'}{m.year ? ` · ${m.year}` : ''}{duracion(m) ? ` · ${duracion(m)}` : ''}</span>
              {m.providers?.length ? <span>· {m.providers.slice(0, 2).join(', ')}</span> : null}
            </div>
            {m.note && <div className="oc-banner-note">«{m.note}»</div>}
            <div className="oc-actions">
              <Button variant="primary" size="sm" icon={Check} onClick={() => responder(m, 'si')}>Sí, la vemos</Button>
              <Button variant="outline" size="sm" icon={Clock} onClick={() => responder(m, 'luego')}>Más tarde</Button>
              <Button variant="ghost" size="sm" icon={X} onClick={() => responder(m, 'no')}>No me apetece</Button>
            </div>
          </div>
        </div>
      ))}

      <div className="oc-segs">
        <Segmented value={seg} onChange={setSeg} options={[
          { value: 'porver', label: <>Por ver{count('porver')}</> },
          { value: 'viendo', label: <>Viendo{count('viendo')}</> },
          { value: 'propuestas', label: <>Propuestas{count('propuestas')}</> },
          { value: 'vistas', label: <>Vistas{count('vistas')}</> },
          { value: 'descartadas', label: <>Descartadas{count('descartadas')}</> },
        ]} />
      </div>

      <div className="oc-toolbar">
        <div className="oc-search"><Input icon={Search} placeholder="Buscar título" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Segmented value={tipo} onChange={setTipo} options={[{ value: 'todo', label: 'Todo' }, { value: 'movie', label: 'Películas' }, { value: 'tv', label: 'Series' }]} />
        {generos.length > 0 && <div style={{ width: 170 }}><Select value={genero} onChange={(e) => setGenero(e.target.value)} placeholder="Todos los géneros" options={generos.map((g) => ({ value: g, label: g }))} /></div>}
        {seg === 'porver' && (
          <div style={{ width: 190 }}>
            <Select value={orden} onChange={(e) => setOrden(e.target.value as Orden)} options={[
              { value: 'plan', label: 'Planificadas primero' }, { value: 'recientes', label: 'Añadidas hace poco' },
              { value: 'titulo', label: 'Por título' }, { value: 'anio', label: 'Más nuevas' },
            ]} />
          </div>
        )}
      </div>

      {loading ? <Loading /> : lista.length === 0 ? (
        filtrando
          ? <Empty icon={Search} title="Nada con ese filtro" action={<Button variant="outline" onClick={() => { setQ(''); setGenero(''); setTipo('todo') }}>Quitar filtros</Button>} />
          : <Vacio seg={seg} pareja={pareja} onAdd={() => setAdding(true)} />
      ) : (
        <div className="oc-grid">
          {lista.map((m) => {
            const nm = notaMedia(m)
            const pend = m.status === 'propuesta' && m.added_by === s.uid && m.partner_response == null
            return (
              <button key={m.id} className="oc-item" onClick={() => open(m.id)}>
                <Poster item={m}>
                  {m.status === 'pendiente' && m.planned_for && <span className="oc-tag tl"><Calendar size={11} />{fecha(m.planned_for)}</span>}
                  {m.status === 'vista' && nm != null && <span className="oc-tag tl score">★ {nota(nm)}</span>}
                  {m.status === 'viendo' && <span className="oc-tag tl"><Eye size={11} />Viendo</span>}
                  {m.status === 'propuesta' && (pend
                    ? <span className="oc-tag tl"><Hourglass size={11} />Esperando</span>
                    : m.partner_response === 'luego' && <span className="oc-tag tl"><Clock size={11} />Más tarde</span>)}
                  {m.media_type === 'tv' && <span className="oc-tag tr">Serie</span>}
                  <span className="oc-who"><Avatar id={m.added_by} size={22} /></span>
                </Poster>
                <div>
                  <div className="oc-title">{m.title}</div>
                  <div className="tiny muted">
                    {m.status === 'vista' && m.watched_on ? `Vista el ${fecha(m.watched_on)}` : [m.year, m.genres?.[0]].filter(Boolean).join(' · ')}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}

      <div className="only-mobile"><Fab icon={Plus} label="Añadir película o serie" onClick={() => setAdding(true)} /></div>
      <MediaAdd open={adding} onClose={() => setAdding(false)} items={items} />
      {abierta && <MediaFicha item={abierta} ratings={ratings} onClose={close} />}
    </Page>
  )
}

function Vacio({ seg, pareja, onAdd }: { seg: Seg; pareja: string; onAdd: () => void }) {
  const txt: Record<Seg, [string, string]> = {
    porver: ['Nada pendiente', 'Añade algo que queráis ver juntos.'],
    viendo: ['No estáis con ninguna serie', 'Cuando empecéis una, pasadla a «Viendo».'],
    propuestas: ['Sin propuestas en el aire', `Proponle algo a ${pareja}.`],
    vistas: ['Aún no hay ninguna vista', 'Al marcarlas como vistas, aquí quedan con vuestras notas.'],
    descartadas: ['Nada descartado', 'Lo que no os apetezca acabará aquí.'],
  }
  const [t, x] = txt[seg]
  return <Empty icon={Clapperboard} title={t} text={x} action={seg !== 'descartadas' ? <Button variant="primary" icon={Plus} onClick={onAdd}>Añadir</Button> : undefined} />
}
