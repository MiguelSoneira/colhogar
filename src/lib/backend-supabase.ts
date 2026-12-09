import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Backend, Filter, ListOpts } from './api'
import type { TableName } from './types'

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY as string | undefined
export const hasSupabase = !!(SUPABASE_URL && SUPABASE_KEY)

let client: SupabaseClient | null = null
export function sb(): SupabaseClient {
  if (!client) client = createClient(SUPABASE_URL!, SUPABASE_KEY!, { auth: { persistSession: true, autoRefreshToken: true } })
  return client
}

const BUCKET = 'adjuntos'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function applyFilters(q: any, where: Filter[] = []) {
  for (const [f, op, v] of where) {
    if (op === 'in') q = q.in(f, v as unknown[])
    else if (op === 'is') q = q.is(f, v)
    else if (op === 'ilike') q = q.ilike(f, v as string)
    else q = q[op](f, v)
  }
  return q
}

function check<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message)
  return r.data as T
}

export function supabaseBackend(householdId: () => string | null): Backend {
  const channels = new Map<string, { n: number; cbs: Set<() => void> }>()
  return {
    async list(t, o: ListOpts = {}) {
      // El servidor devuelve como mucho 1000 filas por petición: se pide por páginas.
      const page = 1000
      const want = o.limit ?? Infinity
      const out: unknown[] = []
      for (let from = 0; from < want; from += page) {
        let q = sb().from(t).select('*')
        q = applyFilters(q, o.where)
        for (const [f, dir] of o.order ?? []) q = q.order(f, { ascending: dir !== 'desc' })
        if (!o.order?.length) q = q.order(t === 'health_profiles' ? 'user_id' : 'id')
        const to = Math.min(from + page, want) - 1
        const rows = check(await q.range(from, to)) as unknown[]
        out.push(...rows)
        if (rows.length < to - from + 1) break
      }
      return out as never
    },
    async insert(t, rows) {
      return check(await sb().from(t).insert(rows as never).select('*'))
    },
    async update(t, where, patch) {
      let q = sb().from(t).update(patch as never)
      q = applyFilters(q, where)
      return check(await q.select('*'))
    },
    async upsert(t, rows, onConflict) {
      return check(await sb().from(t).upsert(rows as never, { onConflict }).select('*'))
    },
    async remove(t, where) {
      let q = sb().from(t).delete()
      q = applyFilters(q, where)
      check(await q)
    },
    async rpc(fn, args) {
      return check(await sb().rpc(fn, args ?? {}))
    },
    async upload(file, name) {
      const h = householdId()
      const safe = name.normalize('NFD').replace(/[^\w.-]+/g, '_').slice(-80)
      const path = `${h}/${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}-${safe}`
      check(await sb().storage.from(BUCKET).upload(path, file, { contentType: (file as File).type || undefined }))
      return path
    },
    async fileUrl(path) {
      const r = await sb().storage.from(BUCKET).createSignedUrl(path, 60 * 60)
      if (r.error) throw new Error(r.error.message)
      return r.data.signedUrl
    },
    async removeFile(path) {
      await sb().storage.from(BUCKET).remove([path])
    },
    subscribe(t: TableName, cb) {
      let entry = channels.get(t)
      if (!entry) {
        entry = { n: 0, cbs: new Set() }
        channels.set(t, entry)
        const e = entry
        sb().channel('rt-' + t)
          .on('postgres_changes', { event: '*', schema: 'public', table: t }, () => e.cbs.forEach((f) => f()))
          .subscribe()
      }
      entry.cbs.add(cb)
      // cambios hechos desde esta misma pestaña: aviso inmediato
      const local = () => cb()
      window.addEventListener('ch:' + t, local)
      return () => { entry!.cbs.delete(cb); window.removeEventListener('ch:' + t, local) }
    },
  }
}
