// Objetivo diario de calorías y macros a partir del perfil y el peso.
import { differenceInYears, parseISO } from 'date-fns'
import type { HealthProfile } from '../../lib/types'

export const ACTIVIDAD: Record<HealthProfile['activity_level'], { factor: number; label: string; desc: string }> = {
  sedentario: { factor: 1.2, label: 'Sedentaria', desc: 'Poco o ningún ejercicio' },
  ligero: { factor: 1.375, label: 'Ligera', desc: 'Ejercicio 1-3 días por semana' },
  moderado: { factor: 1.55, label: 'Moderada', desc: 'Ejercicio 3-5 días por semana' },
  alto: { factor: 1.725, label: 'Alta', desc: 'Ejercicio 6-7 días por semana' },
  muy_alto: { factor: 1.9, label: 'Muy alta', desc: 'Trabajo físico o dos sesiones al día' },
}
/** kcal por kg de grasa corporal */
export const KCAL_KG = 7700
export const MINIMO = { hombre: 1500, mujer: 1200 } as const

export interface Objetivo {
  /** lo que falta en el perfil para poder calcular */
  faltan: string[]
  edad: number | null
  tmb: number | null
  factor: number
  gasto: number | null
  /** kcal/día que suma (+) o resta (−) el objetivo */
  ajuste: number
  calculadas: number | null
  minimo: number | null
  /** se ha subido al mínimo de seguridad */
  enMinimo: boolean
  manual: boolean
  kcal: number | null
  protein: number | null
  fat: number | null
  carbs: number | null
}

/** Objetivo diario: TMB (Mifflin-St Jeor) × actividad ± ritmo, con mínimo de seguridad; macros por g/kg, % de grasa y el resto en hidratos. */
export function objetivoDiario(profile: HealthProfile | null | undefined, pesoKg: number | null | undefined, hoy = new Date()): Objetivo {
  const faltan: string[] = []
  if (!profile) return { faltan: ['perfil'], edad: null, tmb: null, factor: 1.55, gasto: null, ajuste: 0, calculadas: null, minimo: null, enMinimo: false, manual: false, kcal: null, protein: null, fat: null, carbs: null }
  if (!profile.sex) faltan.push('sexo')
  if (!profile.birth_date) faltan.push('fecha de nacimiento')
  if (!profile.height_cm) faltan.push('altura')
  if (!pesoKg) faltan.push('peso')
  const edad = profile.birth_date ? differenceInYears(hoy, parseISO(profile.birth_date)) : null
  const factor = ACTIVIDAD[profile.activity_level]?.factor ?? 1.55
  const signo = profile.goal === 'perder' ? -1 : profile.goal === 'ganar' ? 1 : 0
  const ajuste = Math.round((signo * (profile.goal_rate_kg_week || 0) * KCAL_KG) / 7)
  let tmb: number | null = null, gasto: number | null = null, calculadas: number | null = null, minimo: number | null = null, enMinimo = false
  if (!faltan.length && profile.sex && pesoKg && profile.height_cm && edad != null) {
    tmb = Math.round(10 * pesoKg + 6.25 * profile.height_cm - 5 * edad + (profile.sex === 'hombre' ? 5 : -161))
    gasto = Math.round(tmb * factor)
    minimo = MINIMO[profile.sex]
    calculadas = gasto + ajuste
    if (calculadas < minimo) { enMinimo = true; calculadas = minimo }
  }
  const manual = !!profile.kcal_override
  const kcal = manual ? profile.kcal_override! : calculadas
  let protein: number | null = null, fat: number | null = null, carbs: number | null = null
  if (kcal != null) {
    protein = pesoKg ? Math.round(profile.protein_g_per_kg * pesoKg) : null
    fat = Math.round((kcal * (profile.fat_pct / 100)) / 9)
    carbs = Math.max(0, Math.round((kcal - (protein ?? 0) * 4 - fat * 9) / 4))
  }
  return { faltan: manual ? faltan.filter((f) => f === 'peso') : faltan, edad, tmb, factor, gasto, ajuste, calculadas, minimo, enMinimo, manual, kcal, protein, fat, carbs }
}
