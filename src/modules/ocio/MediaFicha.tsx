import { useEffect, useState } from 'react'
import { Check, Clock, X, Trash2, CalendarPlus, ExternalLink, Eye, CalendarCheck, Save } from 'lucide-react'
import { api } from '../../lib/api'
import { useSession } from '../../lib/session'
import type { MediaItem, MediaRating } from '../../lib/types'
import { fecha, fechaA, fechaLarga, hace, todayStr, toDateStr } from '../../lib/format'
import { Sheet, Button, Field, Input, Textarea, Select, Badge, Avatar, intenta, confirmar, toast } from '../../ui'
import { Poster, MEDIA_STATUS, duracion, media, nota, eventoCompartido, responder } from './shared'

export function MediaFicha({ item: m, ratings, onClose }: { item: MediaItem; ratings: MediaRating[]; onClose: () => void }) {
  const s = useSession()
  const mias = ratings.filter((r) => r.media_id === m.id)
  const mine = mias.find((r) => r.user_id === s.uid)
  const theirs = s.partner ? mias.find((r) => r.user_id === s.partner!.id) : undefined
  const avg = media(mias.map((r) => r.rating))

  const [plan, setPlan] = useState(m.planned_for ?? '')
  const [vistaEl, setVistaEl] = useState(m.watched_on ?? todayStr())
  const [score, setScore] = useState<number | null>(mine?.rating ?? null)
  const [comment, setComment] = useState(mine?.comment ?? '')
  useEffect(() => { setPlan(m.planned_for ?? ''); setVistaEl(m.watched_on ?? todayStr()) }, [m.id, m.planned_for, m.watched_on])
  useEffect(() => { setScore(mine?.rating ?? null); setComment(mine?.comment ?? '') }, [m.id, mine?.rating, mine?.comment])

  const upd = (patch: Partial<MediaItem>, ok?: string) => intenta(() => api.update('media_items', m.id, patch), ok)
  const paraMi = m.status === 'propuesta' && m.added_by !== s.uid && m.partner_response == null
  const cerrada = m.status === 'vista' || m.status === 'descartada'
  const q = encodeURIComponent(m.title)

  async function cambiarEstado(st: MediaItem['status']) {
    const patch: Partial<MediaItem> = { status: st }
    if (st === 'vista' && !m.watched_on) patch.watched_on = todayStr()
    await upd(patch, 'Hecho')
  }

  async function alCalendario() {
    if (!plan) return
    const title = `🎬 ${m.title}`
    const ya = (await api.list('events', { where: [['title', 'eq', title]] })).some((e) => toDateStr(new Date(e.start_at)) === plan)
    if (ya && !(await confirmar('Ya está en el calendario ese día', { detail: '¿La añado otra vez?', ok: 'Añadir' }))) return
    await intenta(async () => {
      if (m.planned_for !== plan) await api.update('media_items', m.id, { planned_for: plan })
      await eventoCompartido({ title, date: plan, description: m.overview })
    }, `En el calendario el ${fecha(plan)}`)
  }

  async function guardarNota() {
    await intenta(() => api.upsert('media_ratings', { media_id: m.id, user_id: s.uid, rating: score, comment: comment.trim() || null }, 'media_id,user_id'), 'Nota guardada')
  }

  async function borrar() {
    if (!(await confirmar(`¿Borrar «${m.title}»?`, { detail: 'Se borran también vuestras notas.', danger: true }))) return
    const ok = await intenta(async () => {
      await api.removeWhere('media_ratings', [['media_id', 'eq', m.id]])
      await api.remove('media_items', m.id)
    })
    if (ok !== undefined) { toast('Borrada'); onClose() }
  }

  const tonoEstado = m.status === 'vista' ? 'ok' : m.status === 'descartada' ? 'bad' : m.status === 'propuesta' ? 'warn' : 'primary'

  return (
    <Sheet open onClose={onClose} wide title={m.media_type === 'tv' ? 'Serie' : 'Película'}
      footer={<>
        <Button variant="ghost" icon={Trash2} onClick={borrar} style={{ marginRight: 'auto', color: 'var(--danger)' }}>Borrar</Button>
        <Button onClick={onClose}>Cerrar</Button>
      </>}>

      <div className="oc-ficha">
        <Poster item={m} size="lg" />
        <div className="stack-sm" style={{ minWidth: 0 }}>
          <div className="row-wrap" style={{ gap: 6 }}>
            <Badge tone={tonoEstado}>{MEDIA_STATUS.find((x) => x.value === m.status)?.label}</Badge>
            {m.partner_response === 'luego' && m.status === 'propuesta' && <Badge tone="info">Más tarde</Badge>}
            {avg != null && <Badge color="var(--accent)">★ {nota(avg)}</Badge>}
          </div>
          <h2>{m.title}</h2>
          {m.original_title && m.original_title !== m.title && <div className="small muted">{m.original_title}</div>}
          <div className="small muted">{[m.year, duracion(m)].filter(Boolean).join(' · ')}</div>
          {m.genres?.length ? <div className="row-wrap" style={{ gap: 4 }}>{m.genres.map((g) => <Badge key={g}>{g}</Badge>)}</div> : null}
          <div className="row tiny muted" style={{ gap: 6, marginTop: 4 }}>
            <Avatar id={m.added_by} size={20} />
            <span>{m.added_by === s.uid ? 'La añadiste tú' : `La añadió ${s.name(m.added_by)}`} {hace(m.created_at)}</span>
          </div>
          {m.note && <div className="oc-quote">«{m.note}»</div>}
          {m.status === 'pendiente' && m.planned_for && <div className="small" style={{ color: 'var(--primary)' }}><b>Planificada:</b> {fechaLarga(m.planned_for)}</div>}
          {m.status === 'vista' && m.watched_on && <div className="small" style={{ color: 'var(--success)' }}><b>Vista</b> el {fechaA(m.watched_on)}</div>}
        </div>
      </div>

      {paraMi && (
        <div className="oc-banner">
          <div className="oc-banner-body">
            <div className="oc-banner-title">{s.name(m.added_by)} te la propone. ¿La veis?</div>
            <div className="oc-actions">
              <Button variant="primary" size="sm" icon={Check} onClick={() => responder(m, 'si')}>Sí, la vemos</Button>
              <Button variant="outline" size="sm" icon={Clock} onClick={() => responder(m, 'luego')}>Más tarde</Button>
              <Button variant="ghost" size="sm" icon={X} onClick={() => responder(m, 'no')}>No me apetece</Button>
            </div>
          </div>
        </div>
      )}

      {m.overview && (
        <div className="oc-section"><h4>Sinopsis</h4><p className="small" style={{ color: 'var(--text-2)', lineHeight: 1.6 }}>{m.overview}</p></div>
      )}

      <div className="oc-section">
        <h4>Dónde verla</h4>
        {m.providers?.length
          ? <div className="row-wrap" style={{ gap: 6 }}>{m.providers.map((p) => <span key={p} className="chip" style={{ cursor: 'default' }}>{p}</span>)}</div>
          : <div className="small faint">No consta en ninguna plataforma</div>}
        <div className="oc-links">
          <a className="btn outline sm" href={m.filmaffinity_url || `https://www.filmaffinity.com/es/search.php?stext=${q}`} target="_blank" rel="noreferrer"><ExternalLink size={15} />Ver en FilmAffinity</a>
          {m.tmdb_id && <a className="btn ghost sm" href={`https://www.themoviedb.org/${m.media_type}/${m.tmdb_id}?language=es-ES`} target="_blank" rel="noreferrer"><ExternalLink size={15} />TMDB</a>}
          <a className="btn ghost sm" href={`https://www.justwatch.com/es/buscar?q=${q}`} target="_blank" rel="noreferrer"><ExternalLink size={15} />JustWatch</a>
        </div>
      </div>

      <div className="oc-section">
        <h4>Estado</h4>
        <div className="form-grid">
          <Field label="Cómo va">
            <Select value={m.status} onChange={(e) => cambiarEstado(e.target.value as MediaItem['status'])} options={MEDIA_STATUS.map((x) => ({ value: x.value, label: x.label }))} />
          </Field>
          {!cerrada && (
            <Field label="Marcar como vista">
              <div className="row">
                <Input type="date" value={vistaEl} max={todayStr()} onChange={(e) => setVistaEl(e.target.value)} />
                <Button variant="primary" icon={Eye} onClick={() => upd({ status: 'vista', watched_on: vistaEl || todayStr() }, '¡Vista! Ahora, la nota')}>Vista</Button>
              </div>
            </Field>
          )}
          {m.status === 'vista' && (
            <Field label="Vista el">
              <Input type="date" value={vistaEl} max={todayStr()} onChange={(e) => { setVistaEl(e.target.value); if (e.target.value) upd({ watched_on: e.target.value }) }} />
            </Field>
          )}
        </div>
        {!cerrada && (
          <Field label="Planificada para">
            <div className="row-wrap">
              <div style={{ flex: '1 1 160px' }}><Input type="date" value={plan} onChange={(e) => setPlan(e.target.value)} /></div>
              <Button icon={CalendarCheck} disabled={plan === (m.planned_for ?? '')} onClick={() => upd({ planned_for: plan || null }, plan ? `Planificada para el ${fecha(plan)}` : 'Sin fecha')}>Guardar</Button>
              <Button variant="outline" icon={CalendarPlus} disabled={!plan} onClick={alCalendario}>Ponerla en el calendario</Button>
            </div>
          </Field>
        )}
      </div>

      {(m.status === 'vista' || m.status === 'viendo') && (
        <div className="oc-section">
          <h4>Vuestras notas</h4>
          {avg != null && (
            <div className="oc-avg">
              <span className="oc-big">{nota(avg)}</span>
              <div className="small"><b>Media de los dos</b><div className="tiny muted">{mias.filter((r) => r.rating != null).length === 2 ? 'Con las dos notas' : 'Falta una nota'}</div></div>
            </div>
          )}
          <div className="oc-rate">
            <Avatar id={s.uid} size={32} />
            <div className="grow">
              <div className="between"><b className="small">Tu nota</b>{score != null && <span className="strong" style={{ color: 'var(--accent)' }}>{score}/10</span>}</div>
              <div className="oc-score">
                {Array.from({ length: 11 }, (_, i) => (
                  <button type="button" key={i} className={score === i ? 'on' : score != null && i < score ? 'in' : ''} onClick={() => setScore(score === i ? null : i)}>{i}</button>
                ))}
              </div>
              <Textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="¿Qué te ha parecido?" />
              <div><Button size="sm" variant="primary" icon={Save} onClick={guardarNota} disabled={score === (mine?.rating ?? null) && comment.trim() === (mine?.comment ?? '')}>Guardar mi nota</Button></div>
            </div>
          </div>
          {s.partner && (
            <div className="oc-rate">
              <Avatar id={s.partner.id} size={32} />
              <div className="grow">
                <div className="between"><b className="small">{s.partner.display_name}</b>
                  {theirs?.rating != null ? <span className="strong" style={{ color: 'var(--accent)' }}>{theirs.rating}/10</span> : <span className="tiny faint">Sin nota todavía</span>}</div>
                {theirs?.comment && <div className="small" style={{ color: 'var(--text-2)' }}>«{theirs.comment}»</div>}
              </div>
            </div>
          )}
        </div>
      )}
    </Sheet>
  )
}
