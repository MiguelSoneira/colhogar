import type { DemoCtx } from '../../demo/seed'

// Datos de ejemplo del módulo para el modo demo: { tabla: filas[] }
// Ejercicios del catálogo de wger (id 'ex-<wger_id>', ver public/data/ejercicios.json).
type Plan = { ex: number; sets: number; reps: string; rest: number; base: number; step: number; reps0: number; warm?: boolean }
type RoutineDef = { name: string; folder: string | null; notes?: string; plan: Plan[] }

const MIGUEL: RoutineDef[] = [
  { name: 'Torso', folder: 'Torso / Pierna', plan: [
    { ex: 73, sets: 4, reps: '6-8', rest: 150, base: 72.5, step: 2.5, reps0: 8, warm: true }, // Press de banca
    { ex: 83, sets: 4, reps: '8-10', rest: 120, base: 60, step: 2.5, reps0: 10 }, // Remo con barra
    { ex: 566, sets: 3, reps: '8-10', rest: 120, base: 40, step: 2.5, reps0: 9 }, // Press de hombros con barra
    { ex: 475, sets: 3, reps: '6-10', rest: 120, base: 0, step: 0, reps0: 8 }, // Dominadas
    { ex: 91, sets: 3, reps: '10-12', rest: 60, base: 30, step: 2.5, reps0: 11 }, // Curl con barra
    { ex: 1185, sets: 3, reps: '10-12', rest: 60, base: 25, step: 2.5, reps0: 12 }, // Tríceps en polea
  ] },
  { name: 'Pierna', folder: 'Torso / Pierna', notes: 'Calentar bien la rodilla antes de la sentadilla.', plan: [
    { ex: 615, sets: 4, reps: '6-8', rest: 180, base: 90, step: 2.5, reps0: 8, warm: true }, // Sentadillas
    { ex: 507, sets: 3, reps: '8-10', rest: 120, base: 80, step: 2.5, reps0: 9 }, // Peso muerto rumano
    { ex: 371, sets: 3, reps: '10-12', rest: 90, base: 150, step: 10, reps0: 12 }, // Prensa
    { ex: 984, sets: 3, reps: '10-12', rest: 90, base: 16, step: 2, reps0: 10 }, // Zancadas
    { ex: 364, sets: 3, reps: '10-12', rest: 60, base: 40, step: 2.5, reps0: 12 }, // Curl femoral
    { ex: 622, sets: 4, reps: '12-15', rest: 60, base: 60, step: 5, reps0: 14 }, // Gemelos de pie
  ] },
  { name: 'Full body', folder: null, plan: [
    { ex: 184, sets: 3, reps: '5', rest: 180, base: 120, step: 2.5, reps0: 5, warm: true }, // Peso muerto
    { ex: 537, sets: 3, reps: '8-10', rest: 120, base: 26, step: 2, reps0: 9 }, // Press inclinado con mancuernas
    { ex: 355, sets: 3, reps: '10-12', rest: 90, base: 60, step: 2.5, reps0: 11 }, // Jalón al pecho
    { ex: 203, sets: 3, reps: '10-12', rest: 90, base: 24, step: 2, reps0: 12 }, // Sentadilla goblet
    { ex: 348, sets: 3, reps: '12-15', rest: 60, base: 10, step: 1, reps0: 14 }, // Elevaciones laterales
    { ex: 167, sets: 3, reps: '15-20', rest: 45, base: 0, step: 0, reps0: 18 }, // Abdominales
  ] },
]

const PAREJA: RoutineDef[] = [
  { name: 'Glúteo y pierna', folder: null, plan: [
    { ex: 294, sets: 4, reps: '8-12', rest: 120, base: 60, step: 5, reps0: 10, warm: true }, // Hip thrust
    { ex: 615, sets: 3, reps: '8-10', rest: 120, base: 40, step: 2.5, reps0: 10 }, // Sentadillas
    { ex: 507, sets: 3, reps: '10-12', rest: 90, base: 40, step: 2.5, reps0: 10 }, // Peso muerto rumano
    { ex: 206, sets: 3, reps: '12', rest: 90, base: 8, step: 1, reps0: 12 }, // Zancadas caminando
    { ex: 1748, sets: 3, reps: '15', rest: 60, base: 35, step: 5, reps0: 15 }, // Abducción en máquina
  ] },
  { name: 'Tren superior', folder: null, plan: [
    { ex: 355, sets: 3, reps: '10-12', rest: 90, base: 32.5, step: 2.5, reps0: 11 }, // Jalón al pecho
    { ex: 567, sets: 3, reps: '10-12', rest: 90, base: 8, step: 1, reps0: 10 }, // Press militar mancuerna
    { ex: 394, sets: 3, reps: '10-12', rest: 90, base: 30, step: 2.5, reps0: 12 }, // Remo sentado
    { ex: 537, sets: 3, reps: '10-12', rest: 90, base: 10, step: 1, reps0: 10 }, // Press inclinado mancuernas
    { ex: 92, sets: 3, reps: '12', rest: 60, base: 7, step: 1, reps0: 12 }, // Curl con mancuerna
    { ex: 1185, sets: 3, reps: '12', rest: 60, base: 15, step: 2.5, reps0: 12 }, // Tríceps en polea
  ] },
]

const NOTES = ['Buenas sensaciones', 'Gimnasio lleno, he cambiado el orden', 'Algo cansado del trabajo', 'Muy bien la última serie', null, null, null, null]

export function demoGimnasio(ctx: DemoCtx): Record<string, Record<string, unknown>[]> {
  const { h, me, partner, id } = ctx
  const now = new Date().toISOString()
  let seed = 7
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }

  const routines: Record<string, unknown>[] = []
  const rex: Record<string, unknown>[] = []
  const workouts: Record<string, unknown>[] = []
  const sets: Record<string, unknown>[] = []

  const addRoutines = (user: string, defs: RoutineDef[]) => defs.map((d, i) => {
    const rid = id()
    routines.push({ id: rid, household_id: h, user_id: user, name: d.name, folder: d.folder, notes: d.notes ?? null, sort: i, created_at: now })
    d.plan.forEach((p, k) => rex.push({
      id: id(), household_id: h, routine_id: rid, exercise_id: 'ex-' + p.ex, sort: k, target_sets: p.sets, target_reps: p.reps,
      target_weight: p.base ? p.base + p.step * 3 : null, rest_seconds: p.rest, notes: null,
    }))
    return { rid, d }
  })

  // Lunes de esta semana
  const monday = new Date(); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))

  const addHistory = (user: string, list: { rid: string; d: RoutineDef }[], weekdays: number[], hour: number, bodyKg: number) => {
    for (let w = 0; w < 8; w++) {
      // Sube el peso cada 2-3 semanas
      const level = Math.floor(w / 2.5)
      weekdays.forEach((wd, j) => {
        if (user === partner && w === 3 && j === 1) return // una semana floja
        const day = new Date(monday); day.setDate(day.getDate() - (7 - w) * 7 + wd)
        if (w === 7 && day.getTime() > Date.now() - 86400000) return // nada en el futuro ni hoy
        const { rid, d } = list[j % list.length]
        const start = new Date(day); start.setHours(hour, Math.floor(rnd() * 40), 0, 0)
        const wid = id()
        let minutes = 8
        d.plan.forEach((p, order) => {
          let k = 1
          const weight = p.base ? p.base + p.step * level : null
          if (p.warm && weight) {
            sets.push({ id: id(), household_id: h, workout_id: wid, exercise_id: 'ex-' + p.ex, set_index: order * 100 + k++, set_type: 'calentamiento', reps: 10, weight: Math.round(weight * 0.5 / 2.5) * 2.5, duration_s: null, distance_m: null, rpe: null, done: true })
          }
          for (let s = 0; s < p.sets; s++) {
            // Las repeticiones caen un poco en las últimas series; al subir de peso, una menos
            const fresh = w % 3 === 0 ? -1 : 0
            const reps = Math.max(3, p.reps0 + fresh - (s >= 2 ? 1 : 0) - (rnd() < 0.25 ? 1 : 0) + (p.base === 0 ? Math.floor(w / 3) : 0))
            const last = s === p.sets - 1 && rnd() < 0.15
            sets.push({ id: id(), household_id: h, workout_id: wid, exercise_id: 'ex-' + p.ex, set_index: order * 100 + k++, set_type: last ? 'fallo' : 'normal', reps, weight, duration_s: null, distance_m: null, rpe: null, done: true })
          }
          minutes += p.sets * (p.rest / 60 + 1) + (p.warm ? 3 : 0)
        })
        minutes = Math.round(minutes + rnd() * 8)
        const end = new Date(start.getTime() + minutes * 60000)
        workouts.push({
          id: wid, household_id: h, user_id: user, routine_id: rid, name: d.name, started_at: start.toISOString(), ended_at: end.toISOString(),
          calories: Math.round(5 * bodyKg * (minutes / 60)), notes: NOTES[Math.floor(rnd() * NOTES.length)],
        })
      })
    }
  }

  const mine = addRoutines(me, MIGUEL)
  const hers = addRoutines(partner, PAREJA)
  addHistory(me, mine, [0, 2, 4], 19, 82) // lunes, miércoles y viernes
  addHistory(partner, hers, [1, 3], 18, 61) // martes y jueves

  return { routines, routine_exercises: rex, workouts, workout_sets: sets }
}
