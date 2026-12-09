import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, Heart, Images, ListTree, MapPin, Camera } from 'lucide-react'
import { useList } from '../../lib/api'
import type { Memory } from '../../lib/types'
import { fecha, fmt, cap } from '../../lib/format'
import { Page, Button, Fab, Input, Segmented, Chip, Stars, Empty, Loading } from '../../ui'
import { TABS, CATEGORIAS, cat, Cover, FotoUrl, useFotos, useIdParam } from './shared'
import { MemoryForm } from './MemoryForm'
import { MemoryFicha } from './MemoryFicha'

export default function Recuerdos() {
  const navigate = useNavigate()
  const { data: todos, loading } = useList('memories', { order: [['date', 'desc']] })
  const { fotos, portada } = useFotos()
  const { id, open, close } = useIdParam()
  const [modo, setModo] = useState<'linea' | 'galeria'>('linea')
  const [categoria, setCategoria] = useState('')
  const [q, setQ] = useState('')
  const [form, setForm] = useState<{ item?: Memory } | null>(null)

  const recuerdos = todos.filter((m) => m.kind === 'recuerdo')
  const usadas = new Set(recuerdos.map((m) => m.category ?? 'Otro'))
  const filtrados = useMemo(() => {
    const t = q.trim().toLowerCase()
    return recuerdos
      .filter((m) => (!categoria || (m.category ?? 'Otro') === categoria) &&
        (!t || [m.title, m.location, m.description].some((x) => (x ?? '').toLowerCase().includes(t))))
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.created_at.localeCompare(a.created_at))
  }, [recuerdos, categoria, q])

  // Año → mes → recuerdos (los que no tienen fecha, al final)
  const porAnio = useMemo(() => {
    const out: { anio: string; meses: { mes: string; items: Memory[] }[]; n: number }[] = []
    for (const m of filtrados) {
      const anio = m.date ? m.date.slice(0, 4) : 'Sin fecha'
      const mes = m.date ? m.date.slice(0, 7) : ''
      let a = out.find((x) => x.anio === anio)
      if (!a) out.push(a = { anio, meses: [], n: 0 })
      let mm = a.meses.find((x) => x.mes === mes)
      if (!mm) a.meses.push(mm = { mes, items: [] })
      mm.items.push(m); a.n++
    }
    return out
  }, [filtrados])

  const ids = new Set(filtrados.map((m) => m.id))
  const galeria = fotos.filter((f) => ids.has(f.entity_id))
  const titulo = (eid: string) => recuerdos.find((m) => m.id === eid)?.title ?? ''

  const abierto = id ? todos.find((m) => m.id === id) : undefined
  useEffect(() => { if (abierto?.kind === 'propuesta') navigate(`/ocio/planes?id=${abierto.id}`, { replace: true }) }, [abierto, navigate])

  const conNota = recuerdos.filter((m) => m.rating != null)
  const mediaEstrellas = conNota.length ? conNota.reduce((a, m) => a + (m.rating ?? 0), 0) / conNota.length : null
  const filtrando = !!(q || categoria)

  return (
    <Page title="Ocio y recuerdos" tabs={TABS}
      subtitle={recuerdos.length ? `${recuerdos.length} ${recuerdos.length === 1 ? 'recuerdo' : 'recuerdos'}${mediaEstrellas ? ` · ★ ${mediaEstrellas.toLocaleString('es-ES', { maximumFractionDigits: 1 })} de media` : ''}` : undefined}
      actions={<Button variant="primary" icon={Plus} className="hide-mobile" onClick={() => setForm({})}>Nuevo recuerdo</Button>}>

      <div className="oc-toolbar">
        <Segmented value={modo} onChange={setModo} options={[{ value: 'linea', label: 'Línea de tiempo', icon: ListTree }, { value: 'galeria', label: 'Galería', icon: Images }]} />
        <div className="oc-search"><Input icon={Search} placeholder="Buscar recuerdo o lugar" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>
      {usadas.size > 1 && (
        <div className="oc-scroll">
          <Chip on={!categoria} onClick={() => setCategoria('')}>Todas</Chip>
          {CATEGORIAS.filter((c) => usadas.has(c.id)).map((c) => (
            <Chip key={c.id} on={categoria === c.id} color={c.color} onClick={() => setCategoria(categoria === c.id ? '' : c.id)}>{c.emoji} {c.id}</Chip>
          ))}
        </div>
      )}

      {loading ? <Loading /> : filtrados.length === 0 ? (
        filtrando
          ? <Empty icon={Search} title="Nada con ese filtro" action={<Button variant="outline" onClick={() => { setQ(''); setCategoria('') }}>Quitar filtros</Button>} />
          : <Empty icon={Heart} title="Aún no hay recuerdos" text="Guardad aquí lo que hacéis juntos." action={<Button variant="primary" icon={Plus} onClick={() => setForm({})}>Nuevo recuerdo</Button>} />
      ) : modo === 'galeria' ? (
        galeria.length === 0
          ? <Empty icon={Camera} title="Todavía no hay fotos" text="Abrid un recuerdo y añadid las vuestras." />
          : <div className="oc-gallery">
              {[...galeria].reverse().map((f) => (
                <button key={f.id} className="oc-shot" onClick={() => open(f.entity_id)}>
                  <FotoUrl path={f.storage_path} alt={titulo(f.entity_id)} />
                  <span>{titulo(f.entity_id)}</span>
                </button>
              ))}
            </div>
      ) : (
        porAnio.map((a) => (
          <div key={a.anio} className="stack">
            <div className="oc-year"><h2>{a.anio}</h2><span className="small muted">{a.n} {a.n === 1 ? 'recuerdo' : 'recuerdos'}</span></div>
            <div className="oc-tl">
              {a.meses.map((mm) => (
                <div key={mm.mes} className="oc-month">
                  {mm.mes && <h4>{cap(fmt(mm.mes + '-01', 'MMMM'))}</h4>}
                  {mm.items.map((m) => {
                    const c = cat(m.category)
                    return (
                      <div key={m.id} className="oc-mem" onClick={() => open(m.id)}>
                        <Cover m={m} foto={portada(m.id)} variant="sq" />
                        <div className="oc-mem-body">
                          <span className="tiny strong" style={{ color: c.color }}>{c.emoji} {m.category ?? 'Recuerdo'}</span>
                          <h3 className="ellipsis">{m.title}</h3>
                          <div className="oc-meta">
                            {m.date && <span>{fecha(m.date)}</span>}
                            {m.location && <span className="ellipsis" style={{ maxWidth: '100%' }}><MapPin size={13} />{m.location}</span>}
                          </div>
                          {m.rating != null && <Stars value={m.rating} size={14} />}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        ))
      )}

      <div className="only-mobile"><Fab icon={Plus} label="Nuevo recuerdo" onClick={() => setForm({})} /></div>
      <MemoryForm open={!!form} onClose={() => setForm(null)} kind="recuerdo" item={form?.item} onSaved={(nid, nuevo) => nuevo && open(nid)} />
      {abierto && abierto.kind === 'recuerdo' && !form && (
        <MemoryFicha m={abierto} foto={portada(abierto.id)} onClose={close} onEdit={() => setForm({ item: abierto })} onOpen={open} />
      )}
    </Page>
  )
}
