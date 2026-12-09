// Capa de datos única. Los módulos SOLO hablan con `api` (nunca con supabase directamente),
// así la misma pantalla funciona contra Supabase o contra el modo demo (localStorage).
import { useCallback, useEffect, useRef, useState } from 'react'
import type { TableName, Tables } from './types'

export type Op = 'eq' | 'neq' | 'in' | 'gte' | 'lte' | 'gt' | 'lt' | 'ilike' | 'is'
export type Filter = [field: string, op: Op, value: unknown]
export interface ListOpts {
  where?: Filter[]
  order?: [field: string, dir?: 'asc' | 'desc'][]
  limit?: number
}
export type Row<T extends TableName> = Tables[T]
export type NewRow<T extends TableName> = Partial<Tables[T]>

export interface Backend {
  list<T extends TableName>(t: T, o?: ListOpts): Promise<Row<T>[]>
  insert<T extends TableName>(t: T, rows: NewRow<T> | NewRow<T>[]): Promise<Row<T>[]>
  update<T extends TableName>(t: T, where: Filter[], patch: NewRow<T>): Promise<Row<T>[]>
  upsert<T extends TableName>(t: T, rows: NewRow<T> | NewRow<T>[], onConflict: string): Promise<Row<T>[]>
  remove<T extends TableName>(t: T, where: Filter[]): Promise<void>
  rpc<R = unknown>(fn: string, args?: Record<string, unknown>): Promise<R>
  upload(file: Blob, name: string): Promise<string> // devuelve storage_path
  fileUrl(path: string): Promise<string>
  removeFile(path: string): Promise<void>
  subscribe(t: TableName, cb: () => void): () => void
}

let backend: Backend | null = null
export function setBackend(b: Backend) { backend = b }
function b(): Backend {
  if (!backend) throw new Error('Backend sin iniciar')
  return backend
}

function changed(t: TableName) { window.dispatchEvent(new Event('ch:' + t)) }
async function mut<R>(t: TableName, p: Promise<R>): Promise<R> { const r = await p; changed(t); return r }

export const api = {
  list: <T extends TableName>(t: T, o?: ListOpts) => b().list(t, o),
  get: async <T extends TableName>(t: T, id: string) => (await b().list(t, { where: [['id', 'eq', id]], limit: 1 }))[0] as Row<T> | undefined,
  insert: async <T extends TableName>(t: T, row: NewRow<T>) => (await mut(t, b().insert(t, row)))[0],
  insertMany: <T extends TableName>(t: T, rows: NewRow<T>[]) => mut(t, b().insert(t, rows)),
  update: async <T extends TableName>(t: T, id: string, patch: NewRow<T>) => (await mut(t, b().update(t, [['id', 'eq', id]], patch)))[0],
  updateWhere: <T extends TableName>(t: T, where: Filter[], patch: NewRow<T>) => mut(t, b().update(t, where, patch)),
  upsert: <T extends TableName>(t: T, rows: NewRow<T> | NewRow<T>[], onConflict: string) => mut(t, b().upsert(t, rows, onConflict)),
  remove: <T extends TableName>(t: T, id: string) => mut(t, b().remove(t, [['id', 'eq', id]])),
  removeWhere: <T extends TableName>(t: T, where: Filter[]) => mut(t, b().remove(t, where)),
  rpc: <R = unknown>(fn: string, args?: Record<string, unknown>) => b().rpc<R>(fn, args),
  /** Avisa de que una tabla cambió por un efecto lateral (p. ej. un disparador). */
  changed,
  upload: (file: Blob, name: string) => b().upload(file, name),
  fileUrl: (path: string) => b().fileUrl(path),
  removeFile: (path: string) => b().removeFile(path),
  subscribe: (t: TableName, cb: () => void) => b().subscribe(t, cb),
}

/** Lista reactiva: carga, y recarga sola cuando la tabla cambia (aquí o en el móvil de la otra persona). */
export function useList<T extends TableName>(t: T, opts: ListOpts = {}, deps: unknown[] = []) {
  const [data, setData] = useState<Row<T>[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const key = JSON.stringify(opts)
  const alive = useRef(true)
  const reload = useCallback(async () => {
    try {
      const rows = await api.list(t, JSON.parse(key) as ListOpts)
      if (alive.current) { setData(rows); setError(null) }
    } catch (e) {
      if (alive.current) setError(e instanceof Error ? e.message : String(e))
    } finally {
      if (alive.current) setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, key, ...deps])
  useEffect(() => {
    alive.current = true
    setLoading(true)
    reload()
    const off = api.subscribe(t, reload)
    return () => { alive.current = false; off() }
  }, [t, reload])
  return { data, loading, error, reload, setData }
}

/** Para cargas que no son una lista simple (varias tablas, cálculos). Recarga al cambiar cualquiera de `watch`. */
export function useLoad<R>(fn: () => Promise<R>, deps: unknown[], watch: TableName[] = []) {
  const [data, setData] = useState<R | undefined>(undefined)
  const [loading, setLoading] = useState(true)
  const alive = useRef(true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(async () => {
    try { const r = await fn(); if (alive.current) setData(r) } finally { if (alive.current) setLoading(false) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  useEffect(() => {
    alive.current = true
    reload()
    const offs = watch.map((w) => api.subscribe(w, reload))
    return () => { alive.current = false; offs.forEach((o) => o()) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload, watch.join(',')])
  return { data, loading, reload }
}
