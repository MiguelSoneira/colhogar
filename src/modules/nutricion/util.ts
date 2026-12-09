// Ayudantes del módulo Nutrición (fechas, persona, alimentos, formatos)
import { useEffect, useMemo, useState } from 'react'
import { addDays, format, parseISO, startOfWeek } from 'date-fns'
import { es } from 'date-fns/locale'
import { useSession } from '../../lib/session'
import { api, useList } from '../../lib/api'
import { addDaysStr, cap, toDateStr } from '../../lib/format'
import type { BodyMetric, Food } from '../../lib/types'

/* ───────── Fechas ───────── */
export const lunesDe = (d: string) => toDateStr(startOfWeek(parseISO(d), { weekStartsOn: 1 }))
export const diasDesde = (ini: string, n: number) => Array.from({ length: n }, (_, i) => toDateStr(addDays(parseISO(ini), i)))
export const f = (d: string, p: string) => format(parseISO(d), p, { locale: es })
/** «lun 7» */
export const diaCorto = (d: string) => cap(f(d, 'EEE d')).replace('.', '')
export function rangoSemana(lunes: string) {
  const dom = addDaysStr(lunes, 6)
  return f(lunes, 'MMM') === f(dom, 'MMM') ? `${f(lunes, 'd')} – ${f(dom, "d 'de' MMMM")}` : `${f(lunes, 'd MMM')} – ${f(dom, 'd MMM')}`
}

/* ───────── Persona que se mira (yo o mi pareja) ───────── */
export function usePersona() {
  const s = useSession()
  const [uid, setUid] = useState(s.uid)
  useEffect(() => setUid(s.uid), [s.uid])
  return { uid, setUid, mia: uid === s.uid }
}
/* ───────── Datos comunes ───────── */
/** Alimentos visibles: los base (household_id null) y los del hogar */
export function useFoods() {
  const { data, loading, reload } = useList('foods', { order: [['name', 'asc']] })
  const byId = useMemo(() => new Map(data.map((x) => [x.id, x])), [data])
  return { foods: data, byId, loading, reload }
}
export const nombreAlimento = (x: Pick<Food, 'name' | 'brand'>) => (x.brand ? `${x.name} · ${x.brand}` : x.name)

export function ultimoPeso(m: BodyMetric[]) {
  const c = m.filter((x) => x.weight_kg != null).sort((a, b) => a.date.localeCompare(b.date))
  return c.length ? { kg: Number(c[c.length - 1].weight_kg), date: c[c.length - 1].date } : null
}
export async function pesoDe(uid: string) {
  const all = await api.list('body_metrics', { where: [['user_id', 'eq', uid]], order: [['date', 'desc']] })
  return ultimoPeso(all)
}

export const kg = (n: number | null | undefined, d = 1) => (n == null ? '—' : `${n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })} kg`)
export const n0 = (n: number | null | undefined) => (n == null ? '—' : Math.round(n).toLocaleString('es-ES'))
export const n1 = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString('es-ES', { maximumFractionDigits: 1 }))
