// Piezas comunes del módulo Ocio y recuerdos.
import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Clapperboard, Sparkles, Heart, Film, Tv } from 'lucide-react'
import { api, useList } from '../../lib/api'
import type { Attachment, MediaItem, Memory } from '../../lib/types'
import { intenta, toast } from '../../ui'
import './ocio.css'

export const TABS = [
  { to: '/ocio/pelis', label: 'Pelis y series', icon: Clapperboard },
  { to: '/ocio/planes', label: 'Planes', icon: Sparkles },
  { to: '/ocio/recuerdos', label: 'Recuerdos', icon: Heart },
]

/* ───────── Categorías de planes y recuerdos ───────── */
export const CATEGORIAS = [
  { id: 'Escapada', emoji: '🧳', color: '#0ea5e9' },
  { id: 'Restaurante', emoji: '🍽️', color: '#f97316' },
  { id: 'Cultura', emoji: '🎭', color: '#8b5cf6' },
  { id: 'Naturaleza', emoji: '🌲', color: '#16a34a' },
  { id: 'Concierto', emoji: '🎵', color: '#ec4899' },
  { id: 'Deporte', emoji: '⚽', color: '#0d9488' },
  { id: 'En casa', emoji: '🛋️', color: '#d97706' },
  { id: 'Viaje', emoji: '✈️', color: '#2563eb' },
  { id: 'Otro', emoji: '✨', color: '#64748b' },
]
export const cat = (id: string | null | undefined) => CATEGORIAS.find((c) => c.id === id) ?? CATEGORIAS[CATEGORIAS.length - 1]

/* ───────── Pelis ───────── */
export const MEDIA_STATUS: { value: MediaItem['status']; label: string }[] = [
  { value: 'propuesta', label: 'Propuesta' },
  { value: 'pendiente', label: 'Por ver' },
  { value: 'viendo', label: 'Viendo' },
  { value: 'vista', label: 'Vista' },
  { value: 'descartada', label: 'Descartada' },
]
export const mediaStatusLabel = (st: MediaItem['status']) => MEDIA_STATUS.find((x) => x.value === st)?.label ?? st

export function duracion(m: Pick<MediaItem, 'media_type' | 'runtime' | 'seasons'>) {
  if (m.media_type === 'tv') return m.seasons ? `${m.seasons} ${m.seasons === 1 ? 'temporada' : 'temporadas'}` : null
  if (!m.runtime) return null
  const h = Math.floor(m.runtime / 60), min = m.runtime % 60
  return h ? `${h} h${min ? ` ${min} min` : ''}` : `${min} min`
}

/** Media de las notas (0–10) que haya. */
export function media(notas: (number | null | undefined)[]) {
  const v = notas.filter((n): n is number => n != null)
  if (!v.length) return null
  return Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10
}
export const nota = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 1 })

/** Carátula, con un fondo cuidado si no hay imagen o no carga. */
export function Poster({ item, size = 'md', children, className = '', onClick }: {
  item: Pick<MediaItem, 'title' | 'poster_url' | 'media_type'>; size?: 'sm' | 'md' | 'lg'; children?: React.ReactNode; className?: string; onClick?: () => void
}) {
  const [bad, setBad] = useState(false)
  useEffect(() => setBad(false), [item.poster_url])
  const Icon = item.media_type === 'tv' ? Tv : Film
  return (
    <div className={`oc-poster ${className}`} onClick={onClick}>
      {item.poster_url && !bad
        ? <img src={item.poster_url} alt={item.title} loading="lazy" onError={() => setBad(true)} />
        : <div className={`oc-ph ${size}`}><Icon size={size === 'sm' ? 14 : size === 'lg' ? 28 : 20} /><b>{item.title}</b></div>}
      {children}
    </div>
  )
}

/** Respuesta a una propuesta de peli o serie. */
export async function responder(m: MediaItem, r: 'si' | 'luego' | 'no') {
  const status: MediaItem['status'] = r === 'si' ? 'pendiente' : r === 'no' ? 'descartada' : 'propuesta'
  await intenta(async () => {
    await api.update('media_items', m.id, { partner_response: r, responded_at: new Date().toISOString(), status })
    toast(r === 'si' ? `«${m.title}» a por ver` : r === 'no' ? 'Descartada' : 'La dejamos para más tarde')
  })
}

/* ───────── ?id= en la URL ───────── */
export function useIdParam() {
  const [params, setParams] = useSearchParams()
  const id = params.get('id')
  const open = useCallback((v: string) => setParams((p) => { const n = new URLSearchParams(p); n.set('id', v); return n }), [setParams])
  const close = useCallback(() => setParams((p) => { const n = new URLSearchParams(p); n.delete('id'); return n }, { replace: true }), [setParams])
  return { id, open, close }
}

/* ───────── Calendario ───────── */
/** Crea un evento compartido de todo el día (categoría «Plan» si existe). */
export async function eventoCompartido(o: { title: string; date: string; location?: string | null; description?: string | null }) {
  const cats = await api.list('event_categories')
  const plan = cats.find((c) => c.name.toLowerCase() === 'plan')
  // Mediodía local: la fecha sale bien la lea quien la lea.
  const start = new Date(`${o.date}T12:00:00`).toISOString()
  return api.insert('events', {
    scope: 'compartido', owner_id: null, is_secret: false, title: o.title, all_day: true, start_at: start, end_at: null,
    location: o.location ?? null, description: o.description ?? null, category_id: plan?.id ?? null,
  })
}
export const enlaceCalendario = (date: string | null | undefined) => '/calendario' + (date ? `?fecha=${date}` : '')

/* ───────── Fotos de planes y recuerdos ───────── */
export function useFotos() {
  const { data } = useList('attachments', { where: [['entity_type', 'eq', 'recuerdo'], ['kind', 'eq', 'foto']], order: [['created_at', 'asc']] })
  const first = new Map<string, Attachment>()
  for (const a of data) if (!first.has(a.entity_id)) first.set(a.entity_id, a)
  return { fotos: data, portada: (id: string) => first.get(id) }
}

export function useFileUrl(path: string | undefined) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    let ok = true
    if (!path) { setUrl(''); return }
    api.fileUrl(path).then((u) => ok && setUrl(u)).catch(() => ok && setUrl(''))
    return () => { ok = false }
  }, [path])
  return url
}

/** Portada de un plan o recuerdo: su primera foto o el color de su categoría. */
export function Cover({ m, foto, variant }: { m: Pick<Memory, 'category'>; foto?: Attachment; variant: 'band' | 'hero' | 'sq' }) {
  const url = useFileUrl(foto?.storage_path)
  const c = cat(m.category)
  return (
    <div className={`oc-cover ${variant}`} style={{ background: `linear-gradient(140deg, color-mix(in srgb, ${c.color} 30%, var(--surface)), color-mix(in srgb, ${c.color} 12%, var(--surface)))` }}>
      {url ? <img src={url} alt="" loading="lazy" /> : <span className="oc-emoji">{c.emoji}</span>}
    </div>
  )
}

export function FotoUrl({ path, alt }: { path: string; alt?: string }) {
  const url = useFileUrl(path)
  return url ? <img src={url} alt={alt ?? ''} loading="lazy" /> : null
}

/** Borra un plan o recuerdo con sus adjuntos. */
export async function borrarMemoria(m: Memory) {
  const adj = await api.list('attachments', { where: [['entity_type', 'eq', 'recuerdo'], ['entity_id', 'eq', m.id]] })
  for (const a of adj) await api.removeFile(a.storage_path).catch(() => undefined)
  if (adj.length) await api.removeWhere('attachments', [['entity_type', 'eq', 'recuerdo'], ['entity_id', 'eq', m.id]])
  await api.remove('memories', m.id)
}
