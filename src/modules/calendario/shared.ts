// Piezas comunes del calendario: fechas, festivos por región, repeticiones y la carga de datos.
import { addDays, addMonths, addWeeks, addYears, differenceInCalendarDays, getDay, parseISO, startOfMonth, startOfWeek } from 'date-fns'
import {
  Baby, Briefcase, Building2, TreePalm, Cake, CalendarDays, Car, Dumbbell, Film, Gift, GraduationCap, Heart, House, Music, PartyPopper,
  PawPrint, Plane, ShoppingBag, Sparkles, Star, Stethoscope, Users, Utensils, Wine, type LucideIcon,
} from 'lucide-react'
import { api, useLoad } from '../../lib/api'
import { toDateStr } from '../../lib/format'
import type { CalEvent, Chore, EventCategory, Holiday, OfficeDay, Profile, VacationDay } from '../../lib/types'

export type Region = Profile['holiday_region']

/* ───────── Fechas ───────── */
export const ds = (d: Date) => toDateStr(d)
export const pd = (s: string) => parseISO(s)
export const addD = (s: string, n: number) => ds(addDays(pd(s), n))
export const isWeekend = (s: string) => { const g = getDay(pd(s)); return g === 0 || g === 6 }
/** Lunes = 0 … domingo = 6 */
export const weekday = (s: string) => (getDay(pd(s)) + 6) % 7
export const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
export const WEEKDAYS_LONG = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

/** Las 6 semanas que pinta un mes (de lunes a domingo). */
export function monthGrid(cursor: string): string[] {
  const first = startOfWeek(startOfMonth(pd(cursor)), { weekStartsOn: 1 })
  return Array.from({ length: 42 }, (_, i) => ds(addDays(first, i)))
}
export function weekDays(cursor: string): string[] {
  const first = startOfWeek(pd(cursor), { weekStartsOn: 1 })
  return Array.from({ length: 7 }, (_, i) => ds(addDays(first, i)))
}
export function range(from: string, to: string): string[] {
  const out: string[] = []
  for (let d = from; d <= to; d = addD(d, 1)) out.push(d)
  return out
}
export const sameMonth = (a: string, b: string) => a.slice(0, 7) === b.slice(0, 7)

/** ISO para guardar. Los eventos de todo el día se guardan a mediodía para que ningún huso los cambie de día. */
export function toIso(date: string, time: string | null) {
  return new Date(`${date}T${time || '12:00'}:00`).toISOString()
}
export const isoDay = (iso: string) => ds(new Date(iso))
export const isoTime = (iso: string) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }

/* ───────── Festivos ───────── */
const REGION_SCOPES: Record<Region, Holiday['scope'][]> = {
  madrid: ['nacional', 'madrid_cm', 'madrid_capital', 'propio'],
  guadalajara: ['nacional', 'clm', 'guadalajara_capital', 'propio'],
}
export const REGION_NAME: Record<Region, string> = { madrid: 'Madrid', guadalajara: 'Guadalajara' }
export const SCOPE_NAME: Record<Holiday['scope'], string> = {
  nacional: 'Nacional', madrid_cm: 'Comunidad de Madrid', madrid_capital: 'Madrid capital',
  clm: 'Castilla-La Mancha', guadalajara_capital: 'Guadalajara capital', propio: 'Nuestro',
}
export const appliesTo = (h: Holiday, r: Region) => REGION_SCOPES[r].includes(h.scope)

/** Fechas festivas de una región. */
export function holidaySet(hs: Holiday[], r: Region): Set<string> {
  return new Set(hs.filter((h) => appliesTo(h, r)).map((h) => h.date))
}

export interface DayHoliday { name: string; label: string; regions: Region[]; own: boolean }
/** Festivos que nos tocan, por fecha, con la etiqueta de a quién afectan. */
export function holidaysByDay(hs: Holiday[], regions: Region[]): Map<string, DayHoliday[]> {
  const map = new Map<string, DayHoliday[]>()
  const uniq = [...new Set(regions)]
  for (const h of hs) {
    const rs = uniq.filter((r) => appliesTo(h, r))
    if (!rs.length) continue
    const label = h.scope === 'propio' ? 'Festivo nuestro' : rs.length === uniq.length ? 'Festivo' : `Festivo ${REGION_NAME[rs[0]]}`
    const list = map.get(h.date) ?? []
    if (!list.some((x) => x.name === h.name)) list.push({ name: h.name, label, regions: rs, own: h.scope === 'propio' })
    map.set(h.date, list)
  }
  return map
}

/** ¿Es laborable para esa región? */
export const isWorkday = (d: string, hol: Set<string>) => !isWeekend(d) && !hol.has(d)

/* ───────── Eventos y repeticiones ───────── */
export interface Occ { ev: CalEvent; key: string; start: Date; end: Date | null; startDay: string; endDay: string }

/** Ocurrencias de los eventos que tocan [from, to], con las repeticiones expandidas. */
export function occurrences(evs: CalEvent[], from: string, to: string): Occ[] {
  const out: Occ[] = []
  const toD = pd(to)
  for (const ev of evs) {
    const s = new Date(ev.start_at)
    const e = ev.end_at ? new Date(ev.end_at) : null
    const ms = e && e > s ? e.getTime() - s.getTime() : 0
    const span = e ? Math.max(0, differenceInCalendarDays(e, s)) : 0
    const step = ev.recurrence === 'anual' ? addYears : ev.recurrence === 'mensual' ? addMonths : ev.recurrence === 'semanal' ? addWeeks : null
    for (let k = 0; k < 5000; k++) {
      const c = step ? step(s, k) : s
      if (differenceInCalendarDays(c, toD) > 0) break
      const startDay = ds(c)
      const endDay = ds(addDays(c, span))
      if (endDay >= from && startDay <= to) {
        out.push({ ev, key: `${ev.id}:${startDay}`, start: c, end: ms ? new Date(c.getTime() + ms) : null, startDay, endDay })
      }
      if (!step) break
    }
  }
  return out.sort((a, b) => sortOcc(a, b))
}
export function sortOcc(a: Occ, b: Occ) {
  const aa = a.ev.all_day || a.startDay !== a.endDay ? 0 : 1
  const bb = b.ev.all_day || b.startDay !== b.endDay ? 0 : 1
  if (aa !== bb) return aa - bb
  return a.start.getTime() - b.start.getTime() || a.ev.title.localeCompare(b.ev.title)
}

/** Color del evento: el de la persona, o el morado de «los dos». */
export const eventOwner = (ev: CalEvent) => (ev.scope === 'compartido' ? null : ev.owner_id)

export const RECURRENCE: { value: '' | 'anual' | 'mensual' | 'semanal'; label: string }[] = [
  { value: '', label: 'No se repite' }, { value: 'anual', label: 'Cada año' }, { value: 'mensual', label: 'Cada mes' }, { value: 'semanal', label: 'Cada semana' },
]
export const recurrenceLabel = (r: CalEvent['recurrence']) => (r === 'anual' ? 'Cada año' : r === 'mensual' ? 'Cada mes' : r === 'semanal' ? 'Cada semana' : null)

/* ───────── Iconos de categoría ───────── */
export const CAT_ICONS: Record<string, LucideIcon> = {
  calendar: CalendarDays, cake: Cake, heart: Heart, sparkles: Sparkles, plane: Plane, stethoscope: Stethoscope, briefcase: Briefcase,
  home: House, users: Users, dumbbell: Dumbbell, gift: Gift, music: Music, utensils: Utensils, 'party-popper': PartyPopper,
  'graduation-cap': GraduationCap, car: Car, baby: Baby, 'paw-print': PawPrint, star: Star, film: Film, 'shopping-bag': ShoppingBag, wine: Wine,
}
export const catIcon = (name: string | null | undefined): LucideIcon => (name && CAT_ICONS[name]) || CalendarDays
export const CAT_COLORS = ['#ec4899', '#e11d48', '#f97316', '#f59e0b', '#84cc16', '#22c55e', '#10b981', '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#64748b']

export const TABS = [
  { to: '/calendario', label: 'Calendario', icon: CalendarDays, end: true },
  { to: '/calendario/vacaciones', label: 'Vacaciones', icon: TreePalm },
  { to: '/calendario/oficina', label: 'Oficina', icon: Building2 },
]

/* ───────── Capas ───────── */
export type Layer = 'mio' | 'pareja' | 'compartido' | 'festivos' | 'vacaciones' | 'oficina' | 'limpieza'
export const ALL_LAYERS: Layer[] = ['mio', 'pareja', 'compartido', 'festivos', 'vacaciones', 'oficina', 'limpieza']
const LS = 'colhogar-cal-capas'
export function loadLayers(): Set<Layer> {
  try { const v = JSON.parse(localStorage.getItem(LS) || 'null') as Layer[] | null; if (Array.isArray(v)) return new Set(v) } catch { /* nada */ }
  return new Set(ALL_LAYERS)
}
export const saveLayers = (s: Set<Layer>) => localStorage.setItem(LS, JSON.stringify([...s]))

/* ───────── Carga de datos ───────── */
export interface CalData {
  events: CalEvent[]; cats: EventCategory[]; holidays: Holiday[]; vac: VacationDay[]; office: OfficeDay[]; chores: Chore[]
}
export function useCalData() {
  return useLoad<CalData>(async () => {
    const [events, cats, holidays, vac, office, chores] = await Promise.all([
      api.list('events', { order: [['start_at', 'asc']] }),
      api.list('event_categories', { order: [['sort', 'asc']] }),
      api.list('holidays', { order: [['date', 'asc']] }),
      api.list('vacation_days', { order: [['date', 'asc']] }),
      api.list('office_days', { order: [['date', 'asc']] }),
      api.list('chores'),
    ])
    return { events, cats, holidays, vac, office, chores: chores.filter((c) => c.next_due) }
  }, [], ['events', 'event_categories', 'holidays', 'vacation_days', 'office_days', 'chores'])
}

/** Agrupa días sueltos en periodos seguidos (los huecos de fin de semana o festivo no cortan). */
export function periods<T extends { date: string }>(days: T[], hol: Set<string>): T[][] {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date))
  const out: T[][] = []
  for (const d of sorted) {
    const last = out[out.length - 1]
    if (last) {
      const prev = last[last.length - 1].date
      let gapOk = true
      for (let x = addD(prev, 1); x < d.date; x = addD(x, 1)) if (isWorkday(x, hol)) { gapOk = false; break }
      if (gapOk) { last.push(d); continue }
    }
    out.push([d])
  }
  return out
}
