// Modo demo: la app entera funciona sin servidor, con datos en localStorage.
// Imita los valores por defecto y los disparadores de la base para que la demo se comporte igual.
import type { Backend, Filter, ListOpts } from './api'
import type { TableName } from './types'
import { demoSeed } from '../demo/seed'
import { DEMO_HOUSEHOLD } from '../demo/ids'

const KEY = 'colhogar-demo-v2'
type Store = Record<string, Record<string, unknown>[]>

let store: Store | null = null
let currentUser = () => ''

function load(): Store {
  if (store) return store
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) { store = JSON.parse(raw) as Store; return store }
  } catch { /* sin datos */ }
  store = demoSeed()
  save()
  return store
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(store)) } catch { /* lleno: seguimos en memoria */ }
}
export function resetDemo() { localStorage.removeItem(KEY); store = null; load() }

const T = (t: string) => (load()[t] ??= [])
const now = () => new Date().toISOString()
const today = () => new Date().toISOString().slice(0, 10)
const addDays = (d: string, n: number) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10) }

// Valores por defecto de cada tabla (los mismos que pone la base)
const USER_FIELDS: Record<string, string[]> = {
  events: ['created_by'], reminders: ['created_by'], attachments: ['created_by'], chore_log: ['done_by'], tasks: ['created_by'],
  shopping_items: ['added_by'], bills: ['created_by'], expenses: ['created_by'], fuel_logs: ['filled_by'],
  media_items: ['added_by'], media_ratings: ['user_id'], memories: ['created_by'], routines: ['user_id'], workouts: ['user_id'],
  body_metrics: ['user_id'], food_logs: ['user_id'], recipes: ['created_by'],
}
const DEFAULTS: Record<string, Record<string, unknown>> = {
  notifications: { type: 'info', body: null, link: null, read_at: null, to_user: null, from_user: null, entity_type: null, entity_id: null },
  reminders: { remind_days_before: 30, done: false, user_id: null, body: null, entity_type: null, entity_id: null },
  events: { scope: 'compartido', is_secret: false, all_day: false, owner_id: null, description: null, category_id: null, end_at: null, location: null, recurrence: null, remind_days_before: null, story: null },
  vacation_allowances: { days_total: 23, carry_over: 0, count_mode: 'laborables' },
  vacation_days: { half_day: false, status: 'aprobada', note: null },
  office_days: { kind: 'oficina', note: null },
  chores: { is_cleaning: true, assigned_to: null, frequency_days: null, next_due: null, last_done: null, room: null, notes: null },
  chore_log: { done_on: '$today' },
  tasks: { priority: 2, done: false, done_at: null, notes: null, assigned_to: null, due_date: null, category: null },
  products: { category: 'Otros', default_unit: 'ud', last_price: null },
  shopping_lists: { archived: false, store: null },
  shopping_items: { quantity: 1, unit: 'ud', category: 'Otros', checked: false, checked_by: null, source: 'manual', price: null, note: null, product_id: null },
  pantry_items: { quantity: 1, unit: 'ud', location: 'Despensa', expires_on: null },
  expense_categories: { color: '#64748b', icon: 'wallet', is_supply: false, sort: 0, monthly_budget: null },
  bills: { issue_date: '$today', paid: true, paid_by: null, category_id: null, supplier: null, concept: null, period_start: null, period_end: null, due_date: null, consumption: null, consumption_unit: null, notes: null },
  expenses: { date: '$today', split: 'compartido', is_adjustment: false, bill_id: null, paid_by: null, category_id: null },
  vehicles: { fuel_type: 'gasolina', initial_km: 0, plate: null, brand: null, model: null, year: null, notes: null },
  fuel_logs: { date: '$today', full_tank: true, price_per_liter: null, station: null, reason: null },
  vehicle_services: { date: '$today', type: 'revision', km: null, cost: null, workshop: null, notes: null, next_date: null, next_km: null },
  vehicle_policies: { type: 'seguro', remind_days_before: 30, provider: null, policy_number: null, start_date: null, cost: null, notes: null },
  media_items: { media_type: 'movie', status: 'propuesta', partner_response: null, responded_at: null, planned_for: null, watched_on: null, note: null, tmdb_id: null, original_title: null, year: null, poster_url: null, overview: null, genres: [], runtime: null, seasons: null, providers: [], filmaffinity_url: null },
  media_ratings: { rating: null, comment: null },
  memories: { kind: 'recuerdo', status: 'pendiente', description: null, date: null, location: null, category: null, rating: null, cost: null, url: null, event_id: null },
  exercises: { muscles: [], muscles_secondary: [], equipment: [], source: 'manual', wger_id: null, name_en: null, category: null, description: null, image_url: null, license: null },
  routines: { sort: 0, folder: null, notes: null },
  routine_exercises: { sort: 0, target_sets: 3, target_reps: '8-12', rest_seconds: 90, target_weight: null, notes: null },
  workouts: { started_at: '$now', ended_at: null, calories: null, notes: null, routine_id: null, name: null },
  workout_sets: { set_index: 1, set_type: 'normal', done: true, reps: null, weight: null, duration_s: null, distance_m: null, rpe: null },
  health_profiles: { activity_level: 'moderado', goal: 'mantener', goal_rate_kg_week: 0.5, protein_g_per_kg: 1.8, fat_pct: 30, sex: null, birth_date: null, height_cm: null, target_weight: null, kcal_override: null },
  body_metrics: { date: '$today', weight_kg: null, body_fat_pct: null, waist_cm: null, chest_cm: null, hip_cm: null, arm_cm: null, thigh_cm: null, neck_cm: null, notes: null },
  foods: { protein_100: 0, carbs_100: 0, fat_100: 0, source: 'manual', brand: null, barcode: null, fiber_100: null, portion_g: null, portion_name: null },
  food_logs: { date: '$today', meal: 'comida', protein: 0, carbs: 0, fat: 0, food_id: null },
  recipes: { servings: 2, tags: [], prep_minutes: null, instructions: null, kcal_per_serving: null },
  recipe_ingredients: { quantity: 1, unit: 'ud', food_id: null, grams: null },
  meal_plan: { meal: 'comida', servings: 2, cooked: false, recipe_id: null, title: null, for_user: null },
  attachments: { caption: null, mime: null, size_bytes: null, duration_s: null },
  event_categories: { color: '#64748b', icon: 'calendar', sort: 0 },
}
const NO_HOUSEHOLD = new Set(['households', 'profiles'])

function withDefaults(t: string, row: Record<string, unknown>) {
  const r: Record<string, unknown> = { ...row }
  const d = DEFAULTS[t] ?? {}
  for (const [k, v] of Object.entries(d)) if (r[k] === undefined) r[k] = v === '$today' ? today() : v === '$now' ? now() : Array.isArray(v) ? [...v] : v
  for (const f of USER_FIELDS[t] ?? []) if (r[f] === undefined) r[f] = currentUser()
  if (t !== 'health_profiles' && r.id === undefined) r.id = crypto.randomUUID()
  if (!NO_HOUSEHOLD.has(t) && r.household_id === undefined && !['holidays', 'exercises', 'foods'].includes(t)) r.household_id = DEMO_HOUSEHOLD
  if (['holidays', 'exercises', 'foods'].includes(t) && r.household_id === undefined) r.household_id = DEMO_HOUSEHOLD
  if (r.created_at === undefined && t !== 'health_profiles') r.created_at = now()
  if (t === 'events' || t === 'pantry_items') r.updated_at = now()
  return r
}

function norm(v: unknown) { return typeof v === 'string' ? v.toLowerCase() : v }
function match(r: Record<string, unknown>, where: Filter[] = []) {
  return where.every(([f, op, v]) => {
    const x = r[f]
    switch (op) {
      case 'eq': return x === v
      case 'neq': return x !== v
      case 'in': return (v as unknown[]).includes(x)
      case 'is': return v === null ? x === null || x === undefined : x === v
      case 'gte': return x != null && (x as string) >= (v as string)
      case 'lte': return x != null && (x as string) <= (v as string)
      case 'gt': return x != null && (x as string) > (v as string)
      case 'lt': return x != null && (x as string) < (v as string)
      case 'ilike': {
        const pat = String(v).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.')
        return new RegExp('^' + pat + '$').test(String(norm(x) ?? ''))
      }
    }
  })
}

// Disparadores equivalentes a los de la base
function afterInsert(t: string, r: Record<string, unknown>) {
  const me = currentUser()
  const other = (T('profiles') as { id: string }[]).find((p) => p.id !== me)?.id
  const myName = (T('profiles') as { id: string; display_name: string }[]).find((p) => p.id === me)?.display_name ?? 'Tu pareja'
  const notify = (type: string, title: string, link: string) => {
    if (!other) return
    T('notifications').push(withDefaults('notifications', { to_user: other, from_user: me, type, title, link, entity_type: t, entity_id: r.id }))
    window.dispatchEvent(new Event('ch:notifications'))
  }
  if (t === 'media_items') notify('pelicula', `${myName} ha añadido ${r.media_type === 'tv' ? 'la serie' : 'la película'} «${r.title}»`, '/ocio/pelis?id=' + r.id)
  if (t === 'memories' && r.kind === 'propuesta') notify('plan', `${myName} propone: ${r.title}`, '/ocio/planes?id=' + r.id)
  if (t === 'events' && r.scope === 'compartido') notify('evento', `${myName} ha añadido un evento compartido: ${r.title}`, '/calendario?fecha=' + String(r.start_at).slice(0, 10))
  if (t === 'chore_log') {
    const c = T('chores').find((x) => x.id === r.chore_id)
    if (c) { c.last_done = r.done_on; c.next_due = c.frequency_days ? addDays(String(r.done_on), Number(c.frequency_days)) : null; window.dispatchEvent(new Event('ch:chores')) }
  }
  afterWrite(t, r)
}
function afterWrite(t: string, r: Record<string, unknown>) {
  if (t === 'vehicle_policies' || t === 'vehicle_services') {
    const kind = t === 'vehicle_policies' ? 'poliza' : 'servicio'
    store!.reminders = T('reminders').filter((x) => !(x.entity_type === kind && x.entity_id === r.id))
    const v = T('vehicles').find((x) => x.id === r.vehicle_id) as { name?: string } | undefined
    if (t === 'vehicle_policies') {
      const ty = String(r.type)
      T('reminders').push(withDefaults('reminders', {
        title: `${ty[0].toUpperCase() + ty.slice(1)} de ${v?.name ?? 'el coche'} caduca`,
        body: [r.provider, r.policy_number ? 'nº ' + r.policy_number : null].filter(Boolean).join(' · '),
        due_date: r.end_date, remind_days_before: r.remind_days_before, entity_type: kind, entity_id: r.id,
      }))
    } else if (r.next_date) {
      T('reminders').push(withDefaults('reminders', {
        title: `Próxima ${r.type} de ${v?.name ?? 'el coche'}`, body: r.next_km ? `o a los ${r.next_km} km` : null,
        due_date: r.next_date, remind_days_before: 15, entity_type: kind, entity_id: r.id,
      }))
    }
    window.dispatchEvent(new Event('ch:reminders'))
  }
}

const files = new Map<string, string>()

export function demoBackend(getUser: () => string): Backend {
  currentUser = getUser
  load()
  return {
    async list(t, o: ListOpts = {}) {
      let rows = T(t).filter((r) => match(r, o.where))
      if (t === 'events') rows = rows.filter((r) => !r.is_secret || r.owner_id === currentUser() || r.created_by === currentUser())
      for (const [f, dir] of [...(o.order ?? [])].reverse()) {
        rows = [...rows].sort((a, b) => {
          const x = a[f] as string | number | null, y = b[f] as string | number | null
          if (x === y) return 0
          if (x == null) return 1
          if (y == null) return -1
          return (x < y ? -1 : 1) * (dir === 'desc' ? -1 : 1)
        })
      }
      if (o.limit) rows = rows.slice(0, o.limit)
      return structuredClone(rows) as never
    },
    async insert(t, rows) {
      const list = (Array.isArray(rows) ? rows : [rows]).map((r) => withDefaults(t, r as Record<string, unknown>))
      T(t).push(...list)
      list.forEach((r) => afterInsert(t, r))
      save()
      return structuredClone(list) as never
    },
    async update(t, where, patch) {
      const out: Record<string, unknown>[] = []
      for (const r of T(t)) if (match(r, where)) {
        Object.assign(r, patch)
        if (t === 'events' || t === 'pantry_items') r.updated_at = now()
        afterWrite(t, r)
        out.push(r)
      }
      save()
      return structuredClone(out) as never
    },
    async upsert(t, rows, onConflict) {
      const keys = onConflict.split(',').map((s) => s.trim())
      const out: Record<string, unknown>[] = []
      for (const row of Array.isArray(rows) ? rows : [rows]) {
        const rr = row as Record<string, unknown>
        const ex = T(t).find((r) => keys.every((k) => r[k] === rr[k]))
        if (ex) { Object.assign(ex, rr); afterWrite(t, ex); out.push(ex) }
        else { const n = withDefaults(t, rr); T(t).push(n); afterInsert(t, n); out.push(n) }
      }
      save()
      return structuredClone(out) as never
    },
    async remove(t, where) {
      load()[t] = T(t).filter((r) => !match(r, where))
      save()
    },
    async rpc(fn) {
      if (fn === 'create_household' || fn === 'join_household') return DEMO_HOUSEHOLD as never
      throw new Error('Función no disponible en modo demo: ' + fn)
    },
    async upload(file, name) {
      const path = `demo/${crypto.randomUUID()}-${name}`
      files.set(path, URL.createObjectURL(file))
      // las fotos pequeñas se guardan para que sobrevivan a recargar
      if (file.size < 400_000) {
        const data = await new Promise<string>((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.readAsDataURL(file) })
        try { localStorage.setItem('colhogar-file:' + path, data) } catch { /* sin sitio */ }
      }
      return path
    },
    async fileUrl(path) {
      if (path.startsWith('http') || path.startsWith('data:')) return path
      return files.get(path) ?? localStorage.getItem('colhogar-file:' + path) ?? ''
    },
    async removeFile(path) { files.delete(path); localStorage.removeItem('colhogar-file:' + path) },
    subscribe(t: TableName, cb) {
      const local = () => cb()
      window.addEventListener('ch:' + t, local)
      return () => window.removeEventListener('ch:' + t, local)
    },
  }
}
