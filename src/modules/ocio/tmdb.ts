// Búsqueda en TMDB con la clave del hogar (v3 «api_key» o token v4 «eyJ…»).
import type { MediaItem } from '../../lib/types'

const BASE = 'https://api.themoviedb.org/3'
export const IMG = 'https://image.tmdb.org/t/p/w342'

async function tmdb<T>(key: string, path: string, params: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const url = new URL(BASE + path)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  const bearer = key.startsWith('eyJ')
  if (!bearer) url.searchParams.set('api_key', key)
  const r = await fetch(url, { signal, headers: { accept: 'application/json', ...(bearer ? { Authorization: `Bearer ${key}` } : {}) } })
  if (r.status === 401) throw new Error('La clave de TMDB no es válida. Revísala en Ajustes.')
  if (!r.ok) throw new Error('TMDB no responde ahora mismo')
  return r.json() as Promise<T>
}

export interface TmdbHit { id: number; media_type: 'movie' | 'tv'; title: string; original: string; year: number | null; poster: string | null; overview: string }

interface RawHit { id: number; media_type: string; title?: string; name?: string; original_title?: string; original_name?: string; release_date?: string; first_air_date?: string; poster_path?: string | null; overview?: string; popularity?: number }

export async function buscar(key: string, q: string, signal?: AbortSignal): Promise<TmdbHit[]> {
  const res = await tmdb<{ results: RawHit[] }>(key, '/search/multi', { query: q, language: 'es-ES', include_adult: 'false' }, signal)
  return res.results
    .filter((r) => r.media_type === 'movie' || r.media_type === 'tv')
    .slice(0, 12)
    .map((r) => {
      const d = r.release_date || r.first_air_date
      return {
        id: r.id, media_type: r.media_type as 'movie' | 'tv', title: r.title ?? r.name ?? '', original: r.original_title ?? r.original_name ?? '',
        year: d ? Number(d.slice(0, 4)) : null, poster: r.poster_path ? IMG + r.poster_path : null, overview: r.overview ?? '',
      }
    })
}

type Prov = { provider_name: string }
interface RawDetail {
  title?: string; name?: string; original_title?: string; original_name?: string; release_date?: string; first_air_date?: string
  poster_path?: string | null; overview?: string; genres?: { name: string }[]; runtime?: number | null; number_of_seasons?: number | null
  'watch/providers'?: { results?: Record<string, { flatrate?: Prov[]; rent?: Prov[]; buy?: Prov[] }> }
}

export type Ficha = Pick<MediaItem, 'tmdb_id' | 'media_type' | 'title' | 'original_title' | 'year' | 'poster_url' | 'overview' | 'genres' | 'runtime' | 'seasons' | 'providers'>

export async function detalles(key: string, hit: TmdbHit): Promise<Ficha> {
  const d = await tmdb<RawDetail>(key, `/${hit.media_type}/${hit.id}`, { language: 'es-ES', append_to_response: 'watch/providers' })
  const es = d['watch/providers']?.results?.ES
  const lista = es?.flatrate?.length ? es.flatrate : [...(es?.rent ?? []), ...(es?.buy ?? [])]
  const providers = [...new Set(lista.map((p) => p.provider_name))]
  const fecha = d.release_date || d.first_air_date
  return {
    tmdb_id: hit.id, media_type: hit.media_type,
    title: d.title ?? d.name ?? hit.title, original_title: d.original_title ?? d.original_name ?? (hit.original || null),
    year: fecha ? Number(fecha.slice(0, 4)) : hit.year, poster_url: d.poster_path ? IMG + d.poster_path : hit.poster,
    overview: d.overview || hit.overview || null, genres: (d.genres ?? []).map((g) => g.name),
    runtime: hit.media_type === 'movie' ? d.runtime ?? null : null, seasons: hit.media_type === 'tv' ? d.number_of_seasons ?? null : null,
    providers,
  }
}
