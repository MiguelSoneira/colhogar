// Cálculos del menú: unidades, cruce con la despensa, lo que falta, cocinar y llevar a la compra.
import { api } from '../../lib/api'
import { todayStr } from '../../lib/format'
import type { Food, Meal, MealPlan, PantryItem, Recipe, RecipeIngredient, ShoppingItem } from '../../lib/types'
import { ALIMENTOS_BASE } from './alimentos-base'

export const MEALS: Meal[] = ['desayuno', 'almuerzo', 'comida', 'merienda', 'cena', 'snack']
export const MEAL_LABEL: Record<Meal, string> = {
  desayuno: 'Desayuno', almuerzo: 'Almuerzo', comida: 'Comida', merienda: 'Merienda', cena: 'Cena', snack: 'Picoteo',
}
export const mealOrder = (m: Meal) => MEALS.indexOf(m)

/* ───────── Nombres ───────── */
const sinAcentos = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '')
/** minúsculas, sin acentos ni espacios de más */
export const normaliza = (s: string) => sinAcentos(s).toLowerCase().replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim()
/** Clave para cruzar nombres: normalizada y sin plural («Tomates» = «tomate», «limones» = «limón»). */
export function clave(s: string) {
  return normaliza(s).split(' ').map((w) => (w.length > 3 ? w.replace(/s$/, '').replace(/e$/, '') : w)).join(' ')
}

/* ───────── Unidades ───────── */
export const UNIDADES = ['g', 'kg', 'ml', 'l', 'ud', 'cucharada', 'cucharadita', 'diente', 'lata', 'paquete', 'pizca', 'al gusto']
type Base = string
const CONV: Record<string, [Base, number]> = {
  g: ['g', 1], gr: ['g', 1], gramo: ['g', 1], gramos: ['g', 1], kg: ['g', 1000], kilo: ['g', 1000], kilos: ['g', 1000],
  ml: ['ml', 1], cl: ['ml', 10], l: ['ml', 1000], litro: ['ml', 1000], litros: ['ml', 1000],
  cucharada: ['ml', 15], cucharadas: ['ml', 15], cda: ['ml', 15], cucharadita: ['ml', 5], cucharaditas: ['ml', 5], cdta: ['ml', 5],
  ud: ['ud', 1], u: ['ud', 1], uds: ['ud', 1], unidad: ['ud', 1], unidades: ['ud', 1], pieza: ['ud', 1], piezas: ['ud', 1],
}
const SIN_MEDIDA = new Set(['pizca', 'al gusto', 'c s', 'cs', 'chorrito'])
/** Unidad base y factor; null si no se puede medir (pizca, al gusto). */
export function canon(unit: string): [Base, number] | null {
  const u = normaliza(unit || 'ud')
  if (SIN_MEDIDA.has(u)) return null
  return CONV[u] ?? [clave(u), 1]
}
export function enUnidad(amountBase: number, unit: string) {
  const c = canon(unit)
  return c ? amountBase / c[1] : amountBase
}
const n1 = (x: number, d = 1) => x.toLocaleString('es-ES', { maximumFractionDigits: d })
/** 1200 g → «1,2 kg»; 0,5 ud → «0,5 ud» */
export function cantidad(amount: number, base: Base) {
  if (base === 'g') return amount >= 1000 ? `${n1(amount / 1000, 2)} kg` : `${Math.round(amount)} g`
  if (base === 'ml') return amount >= 1000 ? `${n1(amount / 1000, 2)} l` : `${Math.round(amount)} ml`
  return `${n1(amount)} ${base}`
}
/** Para llevar a la compra: cantidad redonda en una unidad cómoda */
export function paraCompra(amount: number, base: Base): { quantity: number; unit: string } {
  if (base === 'g') return amount >= 1000 ? { quantity: Math.ceil(amount / 100) / 10, unit: 'kg' } : { quantity: Math.ceil(amount / 10) * 10, unit: 'g' }
  if (base === 'ml') return amount >= 1000 ? { quantity: Math.ceil(amount / 100) / 10, unit: 'l' } : { quantity: Math.ceil(amount / 10) * 10, unit: 'ml' }
  return { quantity: Math.max(1, Math.ceil(amount - 1e-9)), unit: base }
}

/* ───────── Necesidades de un plan ───────── */
export interface Need { key: string; name: string; base: Base; amount: number }
export type Datos = { recipes: Recipe[]; ingredients: RecipeIngredient[]; pantry: PantryItem[] }

export function needsOf(plan: Pick<MealPlan, 'recipe_id' | 'servings'>, d: Pick<Datos, 'recipes' | 'ingredients'>): Need[] {
  if (!plan.recipe_id) return []
  const r = d.recipes.find((x) => x.id === plan.recipe_id)
  if (!r) return []
  const k = (plan.servings || 1) / (r.servings || 1)
  const out: Need[] = []
  for (const i of d.ingredients) {
    if (i.recipe_id !== r.id) continue
    const c = canon(i.unit)
    if (!c || !(i.quantity > 0)) continue
    out.push({ key: clave(i.name), name: i.name, base: c[0], amount: i.quantity * c[1] * k })
  }
  return out
}

type Stock = Map<string, number> // key|base → cantidad en base
const sk = (key: string, base: Base) => key + '|' + base
export function stockOf(pantry: PantryItem[]): { stock: Stock; names: Set<string> } {
  const stock: Stock = new Map(), names = new Set<string>()
  for (const p of pantry) {
    const key = clave(p.name); names.add(key)
    const c = canon(p.unit)
    if (!c) continue
    stock.set(sk(key, c[0]), (stock.get(sk(key, c[0])) ?? 0) + Math.max(0, Number(p.quantity) || 0) * c[1])
  }
  return { stock, names }
}

type PlanLike = Pick<MealPlan, 'id' | 'date' | 'meal' | 'recipe_id' | 'servings' | 'cooked' | 'created_at'>
export const ordenPlan = (a: PlanLike, b: PlanLike) => a.date.localeCompare(b.date) || mealOrder(a.meal) - mealOrder(b.meal) || (a.created_at ?? '').localeCompare(b.created_at ?? '')

/** Consume del stock las necesidades y devuelve lo que no llega. Si el artículo está en la despensa en otra unidad, no se marca. */
function consume(stock: Stock, names: Set<string>, needs: Need[]): Need[] {
  const falta: Need[] = []
  for (const n of needs) {
    const k = sk(n.key, n.base)
    const have = stock.get(k)
    if (have === undefined) {
      if (!names.has(n.key)) falta.push({ ...n })
      continue
    }
    if (have + 1e-9 < n.amount) falta.push({ ...n, amount: n.amount - have })
    stock.set(k, Math.max(0, have - n.amount))
  }
  return junta(falta)
}
export function junta(list: Need[]): Need[] {
  const m = new Map<string, Need>()
  for (const n of list) {
    const k = sk(n.key, n.base)
    const e = m.get(k)
    if (e) e.amount += n.amount
    else m.set(k, { ...n })
  }
  return [...m.values()]
}

/**
 * Lo del salmón: recorre los planes sin cocinar desde hoy, en orden, gastando la despensa.
 * Devuelve, por plan, lo que le falta. Los planes pasados sin cocinar no gastan.
 */
export function faltasPorPlan(plans: PlanLike[], d: Datos, desde = todayStr()): Map<string, Need[]> {
  const { stock, names } = stockOf(d.pantry)
  const out = new Map<string, Need[]>()
  for (const p of plans.filter((x) => !x.cooked && x.date >= desde).sort(ordenPlan)) {
    const f = consume(stock, names, needsOf(p, d))
    if (f.length) out.set(p.id, f)
  }
  return out
}

/** Qué falta en un rango: lo que piden los planes del rango, quitando lo que la despensa conserva tras los planes anteriores. */
export function faltaEnRango(plans: PlanLike[], d: Datos, ini: string, fin: string, hoy = todayStr()) {
  const { stock, names } = stockOf(d.pantry)
  const pend = plans.filter((x) => !x.cooked && x.date >= hoy).sort(ordenPlan)
  for (const p of pend.filter((x) => x.date < ini)) consume(stock, names, needsOf(p, d))
  const enRango = pend.filter((x) => x.date >= ini && x.date <= fin)
  const necesita = junta(enRango.flatMap((p) => needsOf(p, d)))
  const falta: (Need & { total: number })[] = []
  const tenemos: (Need & { otraUnidad?: boolean })[] = []
  for (const n of necesita) {
    const have = stock.get(sk(n.key, n.base))
    if (have === undefined) {
      if (names.has(n.key)) tenemos.push({ ...n, otraUnidad: true })
      else falta.push({ ...n, total: n.amount })
    } else if (have + 1e-9 < n.amount) falta.push({ ...n, total: n.amount, amount: n.amount - have })
    else tenemos.push(n)
  }
  const usos = new Map<string, number>()
  for (const p of enRango) for (const n of needsOf(p, d)) usos.set(sk(n.key, n.base), (usos.get(sk(n.key, n.base)) ?? 0) + 1)
  const byName = (a: Need, b: Need) => a.name.localeCompare(b.name, 'es')
  return { falta: falta.sort(byName), tenemos: tenemos.sort(byName), planes: enRango.length, usos: (n: Need) => usos.get(sk(n.key, n.base)) ?? 0 }
}

/* ───────── Cocinar: descuenta de la despensa ───────── */
export async function cocinar(plan: MealPlan, d: Datos) {
  const needs = needsOf(plan, d)
  const pantry = d.pantry.map((p) => ({ ...p }))
  const cambios = new Map<string, number>()
  for (const n of needs) {
    let rest = n.amount
    const cands = pantry
      .filter((p) => clave(p.name) === n.key && canon(p.unit)?.[0] === n.base && p.quantity > 0)
      .sort((a, b) => (a.expires_on ?? '9999').localeCompare(b.expires_on ?? '9999'))
    for (const p of cands) {
      if (rest <= 0) break
      const f = canon(p.unit)![1]
      const have = p.quantity * f
      const take = Math.min(have, rest)
      p.quantity = Math.max(0, Math.round(((have - take) / f) * 1000) / 1000)
      rest -= take
      cambios.set(p.id, p.quantity)
    }
  }
  for (const [id, quantity] of cambios) await api.update('pantry_items', id, { quantity })
  await api.update('meal_plan', plan.id, { cooked: true })
  return cambios.size
}

/* ───────── A la compra ───────── */
const GRUPO_COMPRA: Record<string, string> = {
  'Verduras y hortalizas': 'Fruta y verdura', Frutas: 'Fruta y verdura', Legumbres: 'Despensa', 'Cereales, pan y pasta': 'Despensa',
  'Carnes y embutidos': 'Carne y pescado', 'Pescados y mariscos': 'Carne y pescado', Huevos: 'Lácteos y huevos', Lácteos: 'Lácteos y huevos',
  'Aceites y grasas': 'Despensa', 'Frutos secos y semillas': 'Despensa', Bebidas: 'Bebidas', 'Dulces, salsas y otros': 'Despensa', Platos: 'Otros',  // Otros = el cajón de Casa
}
const grupoBase = new Map(ALIMENTOS_BASE.map((a) => [clave(a.name.replace(/\s*\(.*\)$/, '')), GRUPO_COMPRA[a.grupo]]))
const categoriaDe = (key: string) => grupoBase.get(key) ?? [...grupoBase].find(([k]) => k.startsWith(key + ' '))?.[1]

/** Añade a la primera lista sin archivar; si ya está el artículo sin marcar (mismo nombre y unidad), suma. */
export async function aLaCompra(items: Need[]) {
  if (!items.length) return 0
  let list = (await api.list('shopping_lists', { where: [['archived', 'eq', false]], order: [['created_at', 'asc']], limit: 1 }))[0]
  if (!list) list = await api.insert('shopping_lists', { name: 'Compra semanal', archived: false })
  const [existing, products] = await Promise.all([
    api.list('shopping_items', { where: [['list_id', 'eq', list.id], ['checked', 'eq', false]] }),
    api.list('products'),
  ])
  const nuevos: Partial<ShoppingItem>[] = []
  for (const n of items) {
    const e = existing.find((x) => clave(x.name) === n.key && canon(x.unit)?.[0] === n.base)
    if (e) {
      const f = canon(e.unit)![1]
      const q = Number(e.quantity) + n.amount / f
      const quantity = n.base === 'ud' ? Math.ceil(q - 1e-9) : f === 1 ? Math.ceil(q / 10 - 1e-9) * 10 : Math.ceil(q * 10 - 1e-9) / 10
      await api.update('shopping_items', e.id, { quantity })
      e.quantity = quantity
      continue
    }
    const prod = products.find((p) => clave(p.name) === n.key)
    const { quantity, unit } = paraCompra(n.amount, n.base)
    nuevos.push({
      list_id: list.id, name: n.name.charAt(0).toUpperCase() + n.name.slice(1), quantity, unit,
      category: prod?.category ?? categoriaDe(n.key) ?? 'Otros', product_id: prod?.id ?? null, source: 'menu',
    })
  }
  if (nuevos.length) await api.insertMany('shopping_items', nuevos)
  return items.length
}

/* ───────── Calorías ───────── */
export interface Macros { kcal: number; protein: number; carbs: number; fat: number }
export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0 }
export function macrosDe(f: Pick<Food, 'kcal_100' | 'protein_100' | 'carbs_100' | 'fat_100'>, grams: number): Macros {
  const k = (Number(grams) || 0) / 100
  return { kcal: Math.round(f.kcal_100 * k), protein: r1(f.protein_100 * k), carbs: r1(f.carbs_100 * k), fat: r1(f.fat_100 * k) }
}
export const r1 = (x: number) => Math.round(x * 10) / 10
export const suma = (a: Macros, b: Macros): Macros => ({ kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat })

/** Gramos de un ingrediente: los puestos a mano, o deducidos de la unidad (g, ml, ud × ración del alimento). */
export function gramosDe(i: Pick<RecipeIngredient, 'quantity' | 'unit' | 'grams'>, food?: Food) {
  if (i.grams != null && i.grams > 0) return i.grams
  const c = canon(i.unit)
  if (!c) return 0
  if (c[0] === 'g' || c[0] === 'ml') return i.quantity * c[1]
  if (c[0] === 'ud' && food?.portion_g) return i.quantity * food.portion_g
  return 0
}
/** Macros de una ración de receta (sin los ingredientes que no tienen alimento) */
export function racionReceta(r: Recipe, ings: RecipeIngredient[], foods: Map<string, Food>) {
  let m = ZERO, g = 0
  for (const i of ings) {
    if (i.recipe_id !== r.id) continue
    const f = i.food_id ? foods.get(i.food_id) : undefined
    const gr = gramosDe(i, f)
    g += gr
    if (f) m = suma(m, macrosDe(f, gr))
  }
  const s = r.servings || 1
  return { kcal: Math.round(m.kcal / s), protein: r1(m.protein / s), carbs: r1(m.carbs / s), fat: r1(m.fat / s), grams: Math.round(g / s) }
}

/** Busca el alimento que corresponde a un nombre («lentejas» → «Lentejas (crudas)») */
export function buscaAlimento(name: string, foods: Food[]) {
  const k = clave(name)
  if (!k) return undefined
  return foods.find((f) => clave(f.name) === k) ?? foods.find((f) => clave(f.name.replace(/\s*\(.*\)\s*$/, '')) === k)
}
