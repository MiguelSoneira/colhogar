// Cálculos y cargas comunes del módulo Gimnasio.
//
// Orden de los ejercicios dentro de un entrenamiento: workout_sets no tiene columna de orden,
// así que set_index guarda las dos cosas: orden del ejercicio × 100 + número de serie.
// (ejercicio 0 → 1, 2, 3…; ejercicio 1 → 101, 102…). Reordenar = cambiar la centena.
import { startOfWeek, addWeeks, differenceInCalendarWeeks, parseISO } from 'date-fns'
import { api, useLoad } from '../../lib/api'
import type { Exercise, Workout, WorkoutSet } from '../../lib/types'
import { num, toDateStr } from '../../lib/format'
import { Activity, BicepsFlexed, Dumbbell, Footprints, HeartPulse, PersonStanding, Shield, Shrink, type LucideIcon } from 'lucide-react'

export const CATEGORIES = ['Pecho', 'Espalda', 'Hombros', 'Brazos', 'Piernas', 'Gemelos', 'Abdominales', 'Cardio']

// Colores de categoría (como los de categorías de gasto: son de dato, no de tema)
export const CAT: Record<string, { color: string; icon: LucideIcon }> = {
  Pecho: { color: '#e0645c', icon: Shield },
  Espalda: { color: '#3b82c4', icon: PersonStanding },
  Hombros: { color: '#d48a1a', icon: Activity },
  Brazos: { color: '#8b5cf6', icon: BicepsFlexed },
  Piernas: { color: '#2f9e6b', icon: Footprints },
  Gemelos: { color: '#0d9488', icon: Footprints },
  Abdominales: { color: '#db2777', icon: Shrink },
  Cardio: { color: '#ef4444', icon: HeartPulse },
}
export const catColor = (c: string | null | undefined) => (c && CAT[c]?.color) || '#64748b'
export const catIcon = (c: string | null | undefined) => (c && CAT[c]?.icon) || Dumbbell

export const SET_TYPES: WorkoutSet['set_type'][] = ['normal', 'calentamiento', 'dropset', 'fallo']
export const SET_LABEL: Record<WorkoutSet['set_type'], string> = { normal: 'Normal', calentamiento: 'Calentamiento', dropset: 'Dropset', fallo: 'Al fallo' }
export const SET_SHORT: Record<WorkoutSet['set_type'], string> = { normal: '', calentamiento: 'W', dropset: 'D', fallo: 'F' }

/** Serie que cuenta para volumen y récords: hecha y no de calentamiento. */
export const isWork = (s: WorkoutSet) => s.done && s.set_type !== 'calentamiento'
export const setVol = (s: Pick<WorkoutSet, 'weight' | 'reps'>) => (s.weight ?? 0) * (s.reps ?? 0)
/** 1RM estimado (Epley) */
export const e1rm = (w: number, r: number) => w * (1 + r / 30)
export const exOrder = (s: Pick<WorkoutSet, 'set_index'>) => Math.floor(s.set_index / 100)

/** kg con un decimal solo si hace falta */
export const kg = (n: number | null | undefined) => { if (n == null) return '—'; const r = Math.round(n * 10) / 10; return num(r, Number.isInteger(r) ? 0 : 1) }
/** volumen grande: 12.450 kg → «12,5 t» */
export const vol = (n: number) => (n >= 10000 ? `${num(n / 1000, 1)} t` : `${num(Math.round(n))} kg`)

export function durMin(w: Pick<Workout, 'started_at' | 'ended_at'>, now = Date.now()) {
  const end = w.ended_at ? Date.parse(w.ended_at) : now
  return Math.max(0, Math.round((end - Date.parse(w.started_at)) / 60000))
}
export function fmtDur(min: number) {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60), m = min % 60
  return m ? `${h} h ${String(m).padStart(2, '0')} min` : `${h} h`
}
export function clock(sec: number) {
  const s = Math.max(0, Math.floor(sec))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`
}

/** Sin tildes y en minúsculas, para buscar. */
export const norm = (t: string | null | undefined) => (t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
export const stripHtml = (t: string | null | undefined) => (t ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

export const weekStart = (d: Date | string) => startOfWeek(typeof d === 'string' ? parseISO(d) : d, { weekStartsOn: 1 })
export const weekKey = (d: Date | string) => toDateStr(weekStart(d))
/** Lunes de las últimas n semanas, de la más antigua a esta. */
export function lastWeeks(n: number) {
  const w0 = weekStart(new Date())
  return Array.from({ length: n }, (_, i) => addWeeks(w0, i - (n - 1)))
}
export const localDay = (iso: string) => toDateStr(new Date(iso))

/** Grupos de un entrenamiento: un bloque por ejercicio, en su orden, con sus series ordenadas. */
export function groupSets(sets: WorkoutSet[]) {
  const m = new Map<string, WorkoutSet[]>()
  for (const s of [...sets].sort((a, b) => a.set_index - b.set_index)) {
    const g = m.get(s.exercise_id) ?? []
    g.push(s)
    m.set(s.exercise_id, g)
  }
  return [...m.entries()]
    .map(([exercise_id, list]) => ({ exercise_id, order: Math.min(...list.map(exOrder)), sets: list }))
    .sort((a, b) => a.order - b.order)
}

export function workoutTotals(sets: WorkoutSet[]) {
  const work = sets.filter(isWork)
  return { volume: work.reduce((a, s) => a + setVol(s), 0), sets: sets.filter((s) => s.done).length, exercises: new Set(sets.map((s) => s.exercise_id)).size }
}

export type Bests = { weight: number; e1rm: number; vol: number }
export type PR = { exercise_id: string; kind: 'peso' | '1rm' | 'volumen'; value: number; reps?: number; weight?: number }
export const PR_LABEL: Record<PR['kind'], string> = { peso: 'Mayor peso', '1rm': 'Mayor 1RM estimado', volumen: 'Mayor volumen en una serie' }

function setBests(list: WorkoutSet[]): Bests & { wSet?: WorkoutSet; rSet?: WorkoutSet; vSet?: WorkoutSet } {
  const b: Bests & { wSet?: WorkoutSet; rSet?: WorkoutSet; vSet?: WorkoutSet } = { weight: 0, e1rm: 0, vol: 0 }
  for (const s of list) {
    if (!isWork(s) || !s.weight || !s.reps) continue
    if (s.weight > b.weight) { b.weight = s.weight; b.wSet = s }
    const r = e1rm(s.weight, s.reps)
    if (r > b.e1rm) { b.e1rm = r; b.rSet = s }
    const v = setVol(s)
    if (v > b.vol) { b.vol = v; b.vSet = s }
  }
  return b
}

/** Récords batidos en cada entrenamiento (solo cuenta si ya había marca anterior de ese ejercicio). */
export function computePRs(workouts: Workout[], byWorkout: Map<string, WorkoutSet[]>) {
  const asc = [...workouts].filter((w) => w.ended_at).sort((a, b) => a.started_at.localeCompare(b.started_at))
  const best = new Map<string, Bests>()
  const out = new Map<string, PR[]>()
  for (const w of asc) {
    const prs: PR[] = []
    for (const g of groupSets(byWorkout.get(w.id) ?? [])) {
      const now = setBests(g.sets)
      if (!now.weight) continue
      const prev = best.get(g.exercise_id)
      if (prev) {
        if (now.weight > prev.weight) prs.push({ exercise_id: g.exercise_id, kind: 'peso', value: now.weight, weight: now.wSet?.weight ?? undefined, reps: now.wSet?.reps ?? undefined })
        if (now.e1rm > prev.e1rm + 0.01) prs.push({ exercise_id: g.exercise_id, kind: '1rm', value: now.e1rm, weight: now.rSet?.weight ?? undefined, reps: now.rSet?.reps ?? undefined })
        if (now.vol > prev.vol) prs.push({ exercise_id: g.exercise_id, kind: 'volumen', value: now.vol, weight: now.vSet?.weight ?? undefined, reps: now.vSet?.reps ?? undefined })
      }
      best.set(g.exercise_id, { weight: Math.max(prev?.weight ?? 0, now.weight), e1rm: Math.max(prev?.e1rm ?? 0, now.e1rm), vol: Math.max(prev?.vol ?? 0, now.vol) })
    }
    out.set(w.id, prs)
  }
  return out
}

/** Historial de un ejercicio: una fila por sesión. */
export function exerciseSessions(exId: string, workouts: Workout[], byWorkout: Map<string, WorkoutSet[]>) {
  return workouts
    .filter((w) => w.ended_at)
    .map((w) => ({ w, sets: (byWorkout.get(w.id) ?? []).filter((s) => s.exercise_id === exId).sort((a, b) => a.set_index - b.set_index) }))
    .filter((x) => x.sets.some((s) => s.done))
    .sort((a, b) => a.w.started_at.localeCompare(b.w.started_at))
    .map((x) => ({ ...x, best: setBests(x.sets) }))
}
export const allTimeBests = (sets: WorkoutSet[]) => setBests(sets)

/** Racha: semanas seguidas con al menos un entrenamiento (si esta semana aún no hay, cuenta desde la anterior). */
export function weekStreak(days: string[]) {
  const weeks = new Set(days.map((d) => weekKey(d)))
  const w0 = weekStart(new Date())
  let i = weeks.has(toDateStr(w0)) ? 0 : 1
  let n = 0
  while (weeks.has(toDateStr(addWeeks(w0, -i)))) { n++; i++ }
  return n
}
export const weeksAgo = (iso: string) => differenceInCalendarWeeks(new Date(), new Date(iso), { weekStartsOn: 1 })

/** Lista con `in` troceada (las URL de la base tienen límite). */
export async function listSetsOf(workoutIds: string[]) {
  const out: WorkoutSet[] = []
  for (let i = 0; i < workoutIds.length; i += 120) {
    const chunk = workoutIds.slice(i, i + 120)
    if (chunk.length) out.push(...(await api.list('workout_sets', { where: [['workout_id', 'in', chunk]] })))
  }
  return out
}

export interface History {
  workouts: Workout[] // todos, del más reciente al más antiguo
  done: Workout[] // terminados
  current: Workout | null // en curso
  byWorkout: Map<string, WorkoutSet[]>
  prs: Map<string, PR[]>
  doneExercises: Map<string, number> // ejercicio → nº de sesiones
}

export async function loadHistory(uid: string): Promise<History> {
  const workouts = await api.list('workouts', { where: [['user_id', 'eq', uid]], order: [['started_at', 'desc']] })
  const sets = await listSetsOf(workouts.map((w) => w.id))
  const byWorkout = new Map<string, WorkoutSet[]>()
  for (const s of sets) { const l = byWorkout.get(s.workout_id) ?? []; l.push(s); byWorkout.set(s.workout_id, l) }
  const done = workouts.filter((w) => w.ended_at)
  const doneExercises = new Map<string, number>()
  for (const w of done) for (const id of new Set((byWorkout.get(w.id) ?? []).filter((s) => s.done).map((s) => s.exercise_id))) doneExercises.set(id, (doneExercises.get(id) ?? 0) + 1)
  return { workouts, done, current: workouts.find((w) => !w.ended_at) ?? null, byWorkout, prs: computePRs(done, byWorkout), doneExercises }
}

export function useHistory(uid: string) {
  return useLoad(() => loadHistory(uid), [uid], ['workouts', 'workout_sets'])
}

/** Nombre a mostrar de un ejercicio */
export const exName = (ex: Exercise | undefined) => ex?.name ?? 'Ejercicio'

/** Empieza un entrenamiento con sus series vacías (los valores se proponen desde la vez anterior). */
export async function startWorkout(opts: { name: string; routine_id?: string | null; items?: { exercise_id: string; sets: number }[] }) {
  const w = await api.insert('workouts', { name: opts.name, routine_id: opts.routine_id ?? null, started_at: new Date().toISOString(), ended_at: null })
  const rows: Partial<WorkoutSet>[] = []
  ;(opts.items ?? []).forEach((it, i) => {
    for (let k = 1; k <= Math.max(1, it.sets); k++) rows.push({ workout_id: w.id, exercise_id: it.exercise_id, set_index: i * 100 + k, set_type: 'normal', done: false, weight: null, reps: null })
  })
  if (rows.length) await api.insertMany('workout_sets', rows)
  return w
}

/** Nombre de un entrenamiento vacío según la hora */
export function defaultName(d = new Date()) {
  const h = d.getHours()
  return h < 12 ? 'Entreno de mañana' : h < 20 ? 'Entreno de tarde' : 'Entreno de noche'
}

/** Primer número de un objetivo de reps tipo «8-12» */
export const repsLow = (t: string | null | undefined) => { const m = /\d+/.exec(t ?? ''); return m ? Number(m[0]) : null }
