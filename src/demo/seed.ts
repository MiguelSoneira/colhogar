// Datos de partida del modo demo. Cada módulo añade los suyos en src/modules/<m>/demo.ts
import { DEMO_HOUSEHOLD, DEMO_ME, DEMO_PARTNER } from './ids'
import { demoCalendario } from '../modules/calendario/demo'
import { demoCasa } from '../modules/casa/demo'
import { demoDinero } from '../modules/dinero/demo'
import { demoCoche } from '../modules/coche/demo'
import { demoOcio } from '../modules/ocio/demo'
import { demoGimnasio } from '../modules/gimnasio/demo'
import { demoNutricion } from '../modules/nutricion/demo'
import festivos from './festivos'

export { DEMO_HOUSEHOLD, DEMO_ME, DEMO_PARTNER }

type Store = Record<string, Record<string, unknown>[]>
const now = () => new Date().toISOString()
const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }
const id = () => crypto.randomUUID()

export function demoSeed(): Store {
  const h = DEMO_HOUSEHOLD
  const s: Store = {
    households: [{ id: h, name: 'Nuestro hogar', invite_code: 'DEMO42', tmdb_api_key: null, created_at: now() }],
    profiles: [
      { id: DEMO_ME, household_id: h, display_name: 'Miguel', color: '#2563eb', avatar_emoji: '🧔', palette: 'salvia', theme_mode: 'auto', holiday_region: 'guadalajara', works_office: true, created_at: now() },
      { id: DEMO_PARTNER, household_id: h, display_name: 'Pareja', color: '#db2777', avatar_emoji: '👩', palette: 'salvia', theme_mode: 'auto', holiday_region: 'madrid', works_office: true, created_at: now() },
    ],
    notifications: [], reminders: [], attachments: [],
    event_categories: [
      ['Cumpleaños', '#ec4899', 'cake'], ['Aniversario', '#e11d48', 'heart'], ['Plan', '#8b5cf6', 'sparkles'], ['Viaje', '#0ea5e9', 'plane'],
      ['Médico', '#10b981', 'stethoscope'], ['Trabajo', '#64748b', 'briefcase'], ['Casa', '#f59e0b', 'home'], ['Familia', '#f97316', 'users'],
      ['Deporte', '#22c55e', 'dumbbell'], ['Otro', '#94a3b8', 'calendar'],
    ].map(([name, color, icon], i) => ({ id: id(), household_id: h, name, color, icon, sort: i + 1 })),
    expense_categories: [
      ['Luz', '#f59e0b', 'zap', true], ['Gas', '#ef4444', 'flame', true], ['Agua', '#0ea5e9', 'droplets', true],
      ['Internet y móvil', '#6366f1', 'wifi', true], ['Alquiler / hipoteca', '#334155', 'home', true], ['Comunidad', '#64748b', 'building', true],
      ['Seguros', '#0f766e', 'shield', true], ['Supermercado', '#22c55e', 'shopping-cart', false], ['Restaurantes', '#f97316', 'utensils', false],
      ['Coche', '#3b82f6', 'car', false], ['Ocio', '#a855f7', 'ticket', false], ['Salud', '#10b981', 'heart-pulse', false],
      ['Ropa', '#ec4899', 'shirt', false], ['Hogar', '#eab308', 'sofa', false], ['Suscripciones', '#8b5cf6', 'repeat', false],
      ['Regalos', '#e11d48', 'gift', false], ['Viajes', '#06b6d4', 'plane', false], ['Otros', '#94a3b8', 'wallet', false],
    ].map(([name, color, icon, is_supply], i) => ({ id: id(), household_id: h, name, color, icon, is_supply, monthly_budget: null, sort: i + 1 })),
    shopping_lists: [{ id: id(), household_id: h, name: 'Compra semanal', store: null, archived: false, created_at: now() }],
    chores: [
      ['Aspirar y fregar suelos', 'Toda la casa', 7, 0], ['Baños a fondo', 'Baños', 7, 1], ['Cocina a fondo', 'Cocina', 7, 2],
      ['Cambiar sábanas', 'Dormitorio', 14, 3], ['Polvo', 'Salón', 7, 4], ['Limpiar nevera', 'Cocina', 30, 10], ['Sacar basura y reciclaje', 'Cocina', 2, 0],
    ].map(([title, room, f, d]) => ({ id: id(), household_id: h, title, room, frequency_days: f, next_due: day(d as number), last_done: null, is_cleaning: true, assigned_to: null, notes: null, created_at: now() })),
    holidays: festivos.map((f) => ({ id: id(), household_id: null, date: f.fecha, name: f.nombre, scope: f.ambito, confirmed: f.confirmado, source: f.fuente ?? null })),
    exercises: [], // se cargan de /data/ejercicios.json al arrancar
  }
  const ctx = { h, me: DEMO_ME, partner: DEMO_PARTNER, day, now, id, store: s }
  for (const add of [demoCalendario, demoCasa, demoDinero, demoCoche, demoOcio, demoGimnasio, demoNutricion]) {
    const extra = add(ctx)
    for (const [t, rows] of Object.entries(extra)) (s[t] ??= []).push(...rows)
  }
  return s
}

export type DemoCtx = {
  h: string; me: string; partner: string
  day: (n: number) => string; now: () => string; id: () => string
  store: Store
}
