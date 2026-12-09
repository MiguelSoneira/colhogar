import { useEffect, useState } from 'react'
import { Search, PenLine, ArrowLeft, Film, Tv } from 'lucide-react'
import { api } from '../../lib/api'
import { useSession } from '../../lib/session'
import type { MediaItem } from '../../lib/types'
import { Sheet, Button, Field, Input, Textarea, Segmented, Badge, Loading, Empty, intenta, toast } from '../../ui'
import { Poster, duracion } from './shared'
import { buscar, detalles, type Ficha, type TmdbHit } from './tmdb'

const VACIA: Ficha = { tmdb_id: null, media_type: 'movie', title: '', original_title: null, year: null, poster_url: null, overview: null, genres: [], runtime: null, seasons: null, providers: [] }

export function MediaAdd({ open, onClose, items }: { open: boolean; onClose: () => void; items: MediaItem[] }) {
  const s = useSession()
  const key = s.household?.tmdb_api_key?.trim() || ''
  const pareja = s.partner?.display_name ?? 'tu pareja'
  const [modo, setModo] = useState<'buscar' | 'ficha'>(key ? 'buscar' : 'ficha')
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<TmdbHit[]>([])
  const [buscando, setBuscando] = useState(false)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState<number | null>(null)
  const [f, setF] = useState<Ficha>(VACIA)
  const [yearTxt, setYearTxt] = useState('')
  const [nota, setNota] = useState('')
  const [estado, setEstado] = useState<'propuesta' | 'pendiente'>(s.partner ? 'propuesta' : 'pendiente')
  const [saving, setSaving] = useState(false)

  // Al abrir, empieza de cero
  useEffect(() => {
    if (!open) return
    setModo(key ? 'buscar' : 'ficha'); setQ(''); setHits([]); setError(''); setF(VACIA); setYearTxt(''); setNota('')
    setEstado(s.partner ? 'propuesta' : 'pendiente')
  }, [open, key, s.partner])

  // Búsqueda con pausa al teclear
  useEffect(() => {
    if (!key || modo !== 'buscar') return
    const t = q.trim()
    if (t.length < 2) { setHits([]); setError(''); return }
    const ctl = new AbortController()
    const h = setTimeout(async () => {
      setBuscando(true)
      try { setHits(await buscar(key, t, ctl.signal)); setError('') }
      catch (e) { if (!ctl.signal.aborted) setError(e instanceof Error ? e.message : String(e)) }
      finally { if (!ctl.signal.aborted) setBuscando(false) }
    }, 350)
    return () => { clearTimeout(h); ctl.abort() }
  }, [q, key, modo])

  const yaEsta = (h: { id?: number; title: string }) =>
    items.find((m) => (h.id != null && m.tmdb_id === h.id) || m.title.trim().toLowerCase() === h.title.trim().toLowerCase())

  async function elegir(h: TmdbHit) {
    setCargando(h.id)
    try {
      const d = await detalles(key, h)
      setF(d); setYearTxt(d.year ? String(d.year) : ''); setModo('ficha')
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), 'error')
    } finally { setCargando(null) }
  }

  async function guardar() {
    const title = f.title.trim()
    if (!title) { toast('Ponle un título', 'error'); return }
    setSaving(true)
    const r = await intenta(() => api.insert('media_items', {
      ...f, title, year: yearTxt ? Number(yearTxt) || null : null, poster_url: f.poster_url?.trim() || null,
      note: nota.trim() || null, status: estado, partner_response: null, responded_at: null,
    }))
    setSaving(false)
    if (r) { toast(estado === 'propuesta' ? `Se la propones a ${pareja}` : `«${title}» a por ver`); onClose() }
  }

  const repetida = modo === 'ficha' && f.title.trim() ? yaEsta({ id: f.tmdb_id ?? undefined, title: f.title }) : undefined
  const desdeTmdb = f.tmdb_id != null

  return (
    <Sheet open={open} onClose={onClose} title={modo === 'buscar' ? 'Añadir película o serie' : desdeTmdb ? 'Revisa y guarda' : 'Añadir a mano'}
      footer={modo === 'ficha' ? (
        <>
          {key && <Button variant="ghost" icon={ArrowLeft} onClick={() => setModo('buscar')} style={{ marginRight: 'auto' }}>Buscar</Button>}
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" loading={saving} onClick={guardar}>{estado === 'propuesta' ? 'Proponer' : 'Añadir'}</Button>
        </>
      ) : undefined}>

      {modo === 'buscar' ? (
        <>
          <Input autoFocus icon={Search} placeholder="Título de la película o serie" value={q} onChange={(e) => setQ(e.target.value)} />
          {error && <div className="small" style={{ color: 'var(--danger)' }}>{error}</div>}
          {buscando && hits.length === 0 ? <Loading /> : q.trim().length >= 2 && hits.length === 0 && !error ? (
            <Empty icon={Search} title="Sin resultados" action={<Button variant="outline" icon={PenLine} onClick={() => { setF({ ...VACIA, title: q.trim() }); setModo('ficha') }}>Añadirla a mano</Button>} />
          ) : (
            <div className="oc-results">
              {hits.map((h) => {
                const dup = yaEsta(h)
                return (
                  <button key={`${h.media_type}-${h.id}`} className="oc-result" onClick={() => elegir(h)} disabled={cargando != null}>
                    <Poster item={{ title: h.title, poster_url: h.poster, media_type: h.media_type }} size="sm" />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="strong ellipsis">{h.title}</div>
                      <div className="tiny muted ellipsis">{h.media_type === 'tv' ? 'Serie' : 'Película'}{h.year ? ` · ${h.year}` : ''}{h.original && h.original !== h.title ? ` · ${h.original}` : ''}</div>
                      {dup && <div style={{ marginTop: 4 }}><Badge tone="warn">Ya está en la lista</Badge></div>}
                    </div>
                    {cargando === h.id && <span className="spinner" style={{ width: 18, height: 18 }} />}
                  </button>
                )
              })}
            </div>
          )}
          {q.trim().length < 2 && (
            <div className="row" style={{ justifyContent: 'center' }}>
              <Button variant="ghost" icon={PenLine} onClick={() => setModo('ficha')}>Prefiero añadirla a mano</Button>
            </div>
          )}
        </>
      ) : (
        <>
          {desdeTmdb ? (
            <div className="oc-picked">
              <Poster item={f} />
              <div className="stack-sm" style={{ minWidth: 0 }}>
                <div><div className="strong">{f.title}</div>
                  <div className="tiny muted">{[f.media_type === 'tv' ? 'Serie' : 'Película', f.year, duracion(f)].filter(Boolean).join(' · ')}</div></div>
                {f.genres?.length ? <div className="row-wrap" style={{ gap: 4 }}>{f.genres.slice(0, 4).map((g) => <Badge key={g}>{g}</Badge>)}</div> : null}
                {f.providers?.length ? <div className="tiny muted">En {f.providers.join(', ')}</div> : <div className="tiny faint">Sin plataforma en España</div>}
              </div>
            </div>
          ) : (
            <div className="form-grid">
              <Field label="Título" full><Input autoFocus value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Cómo se llama" /></Field>
              <Field label="Tipo">
                <Segmented value={f.media_type} onChange={(v) => setF({ ...f, media_type: v })} options={[{ value: 'movie', label: 'Película', icon: Film }, { value: 'tv', label: 'Serie', icon: Tv }]} />
              </Field>
              <Field label="Año"><Input type="number" inputMode="numeric" min={1900} max={2100} value={yearTxt} onChange={(e) => setYearTxt(e.target.value)} placeholder="2024" /></Field>
              <Field label="Carátula (URL, opcional)" full><Input type="url" value={f.poster_url ?? ''} onChange={(e) => setF({ ...f, poster_url: e.target.value })} placeholder="https://…" /></Field>
            </div>
          )}
          {repetida && <Badge tone="warn">Ya la tenéis en «{repetida.title}»</Badge>}
          <Field label="¿Por qué? (opcional)">
            <Textarea rows={2} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Me la recomendó Laura" />
          </Field>
          {s.partner && (
            <div className="oc-choice">
              <button type="button" className={estado === 'propuesta' ? 'on' : ''} onClick={() => setEstado('propuesta')}>
                <b>Proponérsela a {pareja}</b><span>Le llega el aviso y decide</span>
              </button>
              <button type="button" className={estado === 'pendiente' ? 'on' : ''} onClick={() => setEstado('pendiente')}>
                <b>Ya la queremos ver los dos</b><span>Va directa a «Por ver»</span>
              </button>
            </div>
          )}
        </>
      )}
    </Sheet>
  )
}
