// Cálculos del módulo Coche: consumo por depósito lleno, km actuales, gasto y avisos.
import type { FuelLog, Reminder, Vehicle, VehiclePolicy, VehicleService } from '../../lib/types'
import { daysUntil, fechaA, num, todayStr } from '../../lib/format'

export const SERVICE_TYPES: { value: VehicleService['type']; label: string }[] = [
  { value: 'revision', label: 'Revisión' }, { value: 'itv', label: 'ITV' }, { value: 'reparacion', label: 'Reparación' },
  { value: 'neumaticos', label: 'Neumáticos' }, { value: 'otro', label: 'Otro' },
]
export const POLICY_TYPES: { value: VehiclePolicy['type']; label: string }[] = [
  { value: 'seguro', label: 'Seguro' }, { value: 'itv', label: 'ITV' }, { value: 'impuesto', label: 'Impuesto de circulación' }, { value: 'garantia', label: 'Garantía' },
]
export const FUEL_TYPES = ['gasolina', 'diésel', 'híbrido', 'híbrido enchufable', 'eléctrico', 'GLP']
export const REASONS = [
  { value: 'diario', label: 'Diario' }, { value: 'trabajo', label: 'Trabajo' }, { value: 'viaje', label: 'Viaje' }, { value: 'otro', label: 'Otro' },
]
export const serviceLabel = (t: string) => SERVICE_TYPES.find((x) => x.value === t)?.label ?? t
export const policyLabel = (t: string) => POLICY_TYPES.find((x) => x.value === t)?.label ?? t
export const reasonLabel = (r: string | null) => (r ? REASONS.find((x) => x.value === r)?.label ?? r : null)

/** Los títulos que pone la base salen con el tipo en crudo («Itv», «revision»): se enseñan bien escritos. */
export const prettyTitle = (t: string) => t.replace(/^Itv\b/, 'ITV').replace(/\bitv\b/, 'ITV').replace(/\brevision\b/, 'revisión').replace(/\breparacion\b/, 'reparación').replace(/\bneumaticos\b/, 'neumáticos')

const n = (x: unknown) => Number(x) || 0

/** Repostajes en orden de km (y fecha si empatan). */
export const sortFuel = (logs: FuelLog[]) => [...logs].sort((a, b) => n(a.km) - n(b.km) || a.date.localeCompare(b.date))

export interface Tramo { liters: number; km: number; l100: number }
/** Método del depósito lleno: entre dos llenos, litros echados después del primero / km recorridos × 100. Clave: id del repostaje que cierra el tramo. */
export function tramos(logs: FuelLog[]): Map<string, Tramo> {
  const s = sortFuel(logs)
  const m = new Map<string, Tramo>()
  let last = -1
  let acc = 0
  s.forEach((f, i) => {
    if (last >= 0) acc += n(f.liters)
    if (f.full_tank) {
      if (last >= 0) {
        const km = n(f.km) - n(s[last].km)
        if (km > 0) m.set(f.id, { liters: acc, km, l100: (acc / km) * 100 })
      }
      last = i
      acc = 0
    }
  })
  return m
}

export function avgL100(t: Map<string, Tramo>) {
  let l = 0, k = 0
  t.forEach((x) => { l += x.liters; k += x.km })
  return k > 0 ? (l / k) * 100 : null
}
export function avgPrice(logs: FuelLog[]) {
  let l = 0, e = 0
  for (const f of logs) { l += n(f.liters); e += n(f.total) }
  return l > 0 ? e / l : null
}

export function currentKm(v: Vehicle, fuel: FuelLog[], services: VehicleService[]) {
  return Math.max(n(v.initial_km), ...fuel.map((f) => n(f.km)), ...services.map((s) => n(s.km)))
}

/** Año en que cuenta el coste de un papel. */
export const policyDate = (p: VehiclePolicy) => p.start_date ?? p.end_date

export function sums(fuel: FuelLog[], services: VehicleService[], policies: VehiclePolicy[]) {
  const today = todayStr()
  const ym = today.slice(0, 7), y = today.slice(0, 4)
  const fuelMonth = fuel.filter((f) => f.date.startsWith(ym)).reduce((a, f) => a + n(f.total), 0)
  const fuelYear = fuel.filter((f) => f.date.startsWith(y)).reduce((a, f) => a + n(f.total), 0)
  const servYear = services.filter((s) => s.date.startsWith(y)).reduce((a, s) => a + n(s.cost), 0)
  const polYear = policies.filter((p) => policyDate(p).startsWith(y)).reduce((a, p) => a + n(p.cost), 0)
  const all = fuel.reduce((a, f) => a + n(f.total), 0) + services.reduce((a, s) => a + n(s.cost), 0) + policies.reduce((a, p) => a + n(p.cost), 0)
  return { fuelMonth, fuelYear, servYear, polYear, totalYear: fuelYear + servYear + polYear, all }
}

/* ───────── Avisos ───────── */
export type Tone = 'ok' | 'info' | 'warn' | 'bad'
const RANK: Record<Tone, number> = { ok: 0, info: 1, warn: 2, bad: 3 }
const worst = (a: Tone, b: Tone) => (RANK[a] >= RANK[b] ? a : b)
export const toneColor = (t: Tone) => (t === 'ok' ? 'var(--success)' : t === 'warn' ? 'var(--warning)' : t === 'bad' ? 'var(--danger)' : 'var(--info)')

function toneDays(days: number, remind: number): Tone {
  if (days < 0) return 'bad'
  if (days <= remind) return 'warn'
  return days > 60 ? 'ok' : 'info'
}
function toneKm(left: number): Tone {
  if (left < 0) return 'bad'
  if (left <= 1500) return 'warn'
  return left > 5000 ? 'ok' : 'info'
}
function inDays(d: number) {
  if (d === 0) return 'hoy'
  if (d === 1) return 'mañana'
  if (d === -1) return 'ayer'
  return d > 0 ? `en ${num(d)} días` : `hace ${num(-d)} días`
}

export interface Alert {
  key: string; kind: 'poliza' | 'servicio'; type: string; id: string
  text: string; days: number | null; kmLeft: number | null; tone: Tone; sub: string | null; due: string | null
}

const POLICY_WORDS: Record<string, [string, string, string]> = {
  seguro: ['El seguro', 'caduca', 'caducó'],
  itv: ['La ITV', 'caduca', 'caducó'],
  impuesto: ['El impuesto de circulación', 'vence', 'venció'],
  garantia: ['La garantía', 'caduca', 'caducó'],
}

/** Avisos del coche: el último papel de cada tipo y la próxima cita de cada tipo de mantenimiento. */
export function alerts(policies: VehiclePolicy[], services: VehicleService[], km: number): Alert[] {
  const out: Alert[] = []
  const lastPolicy = new Map<string, VehiclePolicy>()
  for (const p of policies) {
    const cur = lastPolicy.get(p.type)
    if (!cur || p.end_date > cur.end_date) lastPolicy.set(p.type, p)
  }
  lastPolicy.forEach((p) => {
    const d = daysUntil(p.end_date)
    // una garantía caducada hace tiempo ya no es un aviso
    if (p.type === 'garantia' && d < -60) return
    const [subj, fut, past] = POLICY_WORDS[p.type] ?? [policyLabel(p.type), 'caduca', 'caducó']
    out.push({
      key: 'p' + p.id, kind: 'poliza', type: p.type, id: p.id,
      text: `${subj} ${d < 0 ? past : fut} ${inDays(d)} — ${fechaA(p.end_date)}`,
      days: d, kmLeft: null, tone: toneDays(d, p.remind_days_before), sub: [p.provider, p.policy_number ? 'nº ' + p.policy_number : null].filter(Boolean).join(' · ') || null, due: p.end_date,
    })
  })
  const lastService = new Map<string, VehicleService>()
  for (const s of services) {
    const cur = lastService.get(s.type)
    if (!cur || s.date > cur.date || (s.date === cur.date && s.created_at > cur.created_at)) lastService.set(s.type, s)
  }
  lastService.forEach((s) => {
    if (!s.next_date && !s.next_km) return
    if (s.type === 'itv' && lastPolicy.has('itv')) return // la ITV ya sale por Papeles
    const label = serviceLabel(s.type).toLowerCase()
    const subj = s.type === 'itv' ? 'La próxima ITV' : s.type === 'otro' ? 'El próximo mantenimiento' : `La próxima ${label}`
    const d = s.next_date ? daysUntil(s.next_date) : null
    const left = s.next_km ? n(s.next_km) - km : null
    let text: string
    if (d != null) text = `${subj} ${d < 0 ? 'tocaba' : 'toca'} ${inDays(d)} — ${fechaA(s.next_date)}`
    else text = `${subj} toca a los ${num(n(s.next_km))} km`
    let tone: Tone = 'ok'
    if (d != null) tone = toneDays(d, 15)
    if (left != null) tone = d != null ? worst(tone, toneKm(left)) : toneKm(left)
    const kmText = left == null ? null : left >= 0 ? `faltan ${num(left)} km` : `te has pasado ${num(-left)} km`
    out.push({ key: 's' + s.id, kind: 'servicio', type: s.type, id: s.id, text, days: d, kmLeft: left, tone, sub: kmText, due: s.next_date })
  })
  return out.sort((a, b) => RANK[b.tone] - RANK[a.tone] || (a.days ?? 99999) - (b.days ?? 99999))
}

/** Recordatorios pendientes de este coche, por fecha. */
export function vehicleReminders(rem: Reminder[], policies: VehiclePolicy[], services: VehicleService[]) {
  const ids = new Set([...policies.map((p) => p.id), ...services.map((s) => s.id)])
  return rem.filter((r) => r.entity_id && ids.has(r.entity_id) && !r.done).sort((a, b) => a.due_date.localeCompare(b.due_date))
}

/** Misma fecha, un año después (29 feb → 28 feb). */
export function plusYear(d: string) {
  const y = Number(d.slice(0, 4)) + 1
  const md = d.slice(5) === '02-29' ? '02-28' : d.slice(5)
  return `${y}-${md}`
}

export const r2 = (x: number) => Math.round(x * 100) / 100
export const r3 = (x: number) => Math.round(x * 1000) / 1000
/** '1,5' o '1.5' → 1.5; vacío → null */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(/\s/g, '')
  if (!t) return null
  const x = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t)
  return Number.isFinite(x) ? x : null
}
