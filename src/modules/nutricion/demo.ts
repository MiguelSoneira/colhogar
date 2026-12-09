import type { DemoCtx } from '../../demo/seed'
import { addDaysStr, todayStr, toDateStr } from '../../lib/format'
import type { Food, Meal, MealPlan, Recipe, RecipeIngredient } from '../../lib/types'
import { ALIMENTOS_BASE } from './alimentos-base'
import { needsOf, paraCompra, racionReceta } from './calculo'
import { startOfWeek } from 'date-fns'

type Row = Record<string, unknown>
// [nombre, cantidad, unidad, alimento (si se llama distinto), gramos (si no se deducen)]
type IngT = [string, number, string, string?, number?]
interface RecT { name: string; servings: number; mins: number; tags: string[]; ings: IngT[]; instr: string }

const RECETAS: Record<string, RecT> = {
  salmon: {
    name: 'Salmón al horno con patatas', servings: 2, mins: 40, tags: ['pescado', 'horno'],
    ings: [['Salmón', 400, 'g'], ['Patata', 400, 'g'], ['Cebolla', 1, 'ud'], ['Limón', 1, 'ud'], ['Aceite de oliva', 2, 'cucharada', undefined, 26], ['Eneldo', 1, 'al gusto']],
    instr: '1. Precalienta el horno a 200 °C.\n2. Corta las patatas en rodajas finas y la cebolla en juliana. Hornéalas 20 minutos con un chorro de aceite y sal.\n3. Pon encima los lomos de salmón con rodajas de limón y eneldo.\n4. Hornea 12-15 minutos más, hasta que el salmón esté jugoso.',
  },
  lentejas: {
    name: 'Lentejas estofadas', servings: 4, mins: 60, tags: ['legumbres', 'cuchara', 'tupper'],
    ings: [['Lentejas', 300, 'g', 'Lentejas (crudas)'], ['Chorizo', 100, 'g'], ['Patata', 300, 'g'], ['Zanahoria', 2, 'ud'], ['Cebolla', 1, 'ud'], ['Pimiento verde', 1, 'ud'], ['Ajo', 2, 'diente', 'Ajo', 10], ['Aceite de oliva', 2, 'cucharada', undefined, 26], ['Pimentón', 1, 'al gusto']],
    instr: '1. Sofríe en la olla la cebolla, el pimiento, el ajo y la zanahoria picados.\n2. Añade el chorizo en rodajas y el pimentón.\n3. Echa las lentejas lavadas y la patata chascada, cubre con agua y cuece a fuego suave 40 minutos.\n4. Rectifica de sal y deja reposar 5 minutos.',
  },
  tortilla: {
    name: 'Tortilla de patatas', servings: 4, mins: 45, tags: ['huevo', 'vegetariana', 'clásica'],
    ings: [['Huevos', 6, 'ud', 'Huevo'], ['Patata', 600, 'g'], ['Cebolla', 1, 'ud'], ['Aceite de oliva', 4, 'cucharada', undefined, 40], ['Sal', 1, 'pizca']],
    instr: '1. Pela y corta las patatas y la cebolla en láminas finas.\n2. Confítalas en abundante aceite a fuego medio unos 20 minutos.\n3. Escúrrelas y mézclalas con los huevos batidos y sal. Deja reposar 5 minutos.\n4. Cuaja la tortilla en una sartén por los dos lados.',
  },
  curry: {
    name: 'Pollo al curry con arroz', servings: 2, mins: 35, tags: ['pollo', 'arroz'],
    ings: [['Pechuga de pollo', 400, 'g'], ['Arroz', 160, 'g', 'Arroz blanco (crudo)'], ['Cebolla', 1, 'ud'], ['Leche de coco', 200, 'ml', 'Leche de coco', 200], ['Curry en polvo', 1, 'al gusto'], ['Aceite de oliva', 1, 'cucharada', undefined, 13]],
    instr: '1. Cuece el arroz en agua con sal 18 minutos.\n2. Dora el pollo en dados con la cebolla picada.\n3. Añade el curry, remueve un minuto y echa la leche de coco.\n4. Cocina 10 minutos a fuego suave y sirve con el arroz.',
  },
  merluza: {
    name: 'Merluza en salsa verde', servings: 2, mins: 25, tags: ['pescado', 'ligera'],
    ings: [['Merluza', 400, 'g'], ['Guisantes', 100, 'g'], ['Ajo', 3, 'diente', 'Ajo', 15], ['Harina de trigo', 1, 'cucharada', 'Harina de trigo', 10], ['Aceite de oliva', 3, 'cucharada', undefined, 39], ['Perejil', 1, 'al gusto']],
    instr: '1. Dora los ajos laminados en una cazuela con el aceite.\n2. Añade la harina, remueve y echa un vaso de agua o caldo de pescado.\n3. Pon la merluza y los guisantes y cocina 6-8 minutos moviendo la cazuela.\n4. Termina con perejil picado.',
  },
  garbanzos: {
    name: 'Ensalada de garbanzos con atún', servings: 2, mins: 15, tags: ['legumbres', 'rápida', 'tupper'],
    ings: [['Garbanzos cocidos', 400, 'g'], ['Tomate', 2, 'ud'], ['Pepino', 1, 'ud'], ['Cebolla', 0.5, 'ud'], ['Atún al natural', 2, 'lata', 'Atún al natural (lata)', 112], ['Aceite de oliva', 2, 'cucharada', undefined, 26]],
    instr: '1. Escurre y enjuaga los garbanzos.\n2. Pica el tomate, el pepino y la cebolla.\n3. Mezcla todo con el atún desmigado.\n4. Aliña con aceite, vinagre y sal.',
  },
  bolonesa: {
    name: 'Macarrones a la boloñesa', servings: 4, mins: 35, tags: ['pasta', 'tupper'],
    ings: [['Macarrones', 320, 'g', 'Pasta (cruda)'], ['Carne picada mixta', 400, 'g'], ['Tomate triturado', 400, 'g'], ['Cebolla', 1, 'ud'], ['Zanahoria', 1, 'ud'], ['Aceite de oliva', 2, 'cucharada', undefined, 26], ['Parmesano', 40, 'g']],
    instr: '1. Sofríe la cebolla y la zanahoria picadas.\n2. Añade la carne y dórala bien.\n3. Echa el tomate y cocina 20 minutos a fuego suave.\n4. Cuece la pasta, mézclala con la salsa y sirve con parmesano.',
  },
  crema: {
    name: 'Crema de calabacín', servings: 4, mins: 30, tags: ['verdura', 'cena ligera', 'vegetariana'],
    ings: [['Calabacín', 2, 'ud'], ['Patata', 200, 'g'], ['Puerro', 1, 'ud'], ['Aceite de oliva', 1, 'cucharada', undefined, 13], ['Queso fresco batido', 125, 'g', 'Queso fresco batido 0 %']],
    instr: '1. Rehoga el puerro en rodajas con el aceite.\n2. Añade el calabacín y la patata troceados y cubre con agua.\n3. Cuece 20 minutos, añade el queso batido y tritura hasta que quede fina.',
  },
  pavo: {
    name: 'Pavo a la plancha con verduras', servings: 2, mins: 20, tags: ['rápida', 'ligera'],
    ings: [['Pechuga de pavo', 300, 'g'], ['Calabacín', 1, 'ud'], ['Pimiento rojo', 1, 'ud'], ['Champiñones', 200, 'g'], ['Aceite de oliva', 1, 'cucharada', undefined, 13]],
    instr: '1. Corta las verduras en tiras y saltéalas a fuego vivo 6-8 minutos.\n2. Haz los filetes de pavo a la plancha, 3 minutos por lado.\n3. Sirve con las verduras y un poco de sal en escamas.',
  },
  revuelto: {
    name: 'Revuelto de champiñones y jamón', servings: 2, mins: 15, tags: ['huevo', 'rápida', 'cena'],
    ings: [['Huevos', 4, 'ud', 'Huevo'], ['Champiñones', 250, 'g'], ['Jamón serrano', 60, 'g'], ['Ajo', 1, 'diente', 'Ajo', 5], ['Aceite de oliva', 1, 'cucharada', undefined, 13]],
    instr: '1. Saltea el ajo y los champiñones laminados hasta que suelten el agua.\n2. Añade el jamón en tiras.\n3. Baja el fuego, echa los huevos batidos y remueve hasta que cuajen jugosos.',
  },
  avena: {
    name: 'Gachas de avena con plátano', servings: 1, mins: 5, tags: ['desayuno', 'rápida'],
    ings: [['Copos de avena', 50, 'g'], ['Leche semidesnatada', 200, 'ml'], ['Plátano', 1, 'ud']],
    instr: '1. Calienta la leche con la avena 3-4 minutos removiendo.\n2. Sirve con el plátano en rodajas y canela.',
  },
}

/** Generador repetible para que el «ruido» sea siempre el mismo */
function rnd(seed: number) {
  let s = seed
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
}
const r1 = (x: number) => Math.round(x * 10) / 10

export function demoNutricion(ctx: DemoCtx): Record<string, Row[]> {
  const { h, me, partner, id, now } = ctx
  const hoy = todayStr()
  const D = (n: number) => addDaysStr(hoy, n)

  /* Alimentos base, comunes a todos los hogares */
  const foods: Food[] = ALIMENTOS_BASE.map(({ grupo: _g, ...a }) => ({ ...a, id: id(), household_id: null, brand: null, barcode: null, source: 'base' as const }))
  foods.push({ id: id(), household_id: h, name: 'Bizcocho casero de yogur', brand: null, barcode: null, kcal_100: 360, protein_100: 6, carbs_100: 50, fat_100: 15, fiber_100: 1, portion_g: 60, portion_name: '1 trozo', source: 'manual' })
  const byName = new Map(foods.map((x) => [x.name, x]))
  const fid = (n: string) => byName.get(n)?.id ?? null
  const foodMap = new Map(foods.map((x) => [x.id, x]))

  /* Recetas */
  const recipes: Recipe[] = [], ingredients: RecipeIngredient[] = [], rid: Record<string, string> = {}
  Object.entries(RECETAS).forEach(([k, r], i) => {
    const rec: Recipe = { id: id(), household_id: h, name: r.name, servings: r.servings, prep_minutes: r.mins, instructions: r.instr, tags: r.tags, kcal_per_serving: null, created_by: i % 3 === 2 ? partner : me, created_at: now() }
    rid[k] = rec.id
    recipes.push(rec)
    for (const [name, quantity, unit, food, grams] of r.ings) ingredients.push({ id: id(), household_id: h, recipe_id: rec.id, name, quantity, unit, food_id: fid(food ?? name), grams: grams ?? null })
  })
  for (const r of recipes) r.kcal_per_serving = racionReceta(r, ingredients, foodMap).kcal || null

  /* Menú: esta semana y la siguiente. Salmón hoy, mañana y pasado, y un 4.º día a los cuatro días. */
  const lunes = toDateStr(startOfWeek(new Date(), { weekStartsOn: 1 }))
  const plans: MealPlan[] = []
  const plan = (date: string, meal: Meal, key: string | null, servings = 2, title: string | null = null, for_user: string | null = null) =>
    plans.push({ id: id(), household_id: h, date, meal, recipe_id: key ? rid[key] : null, title, for_user, servings, cooked: date < hoy, created_at: now() })
  const SALMON = new Set([D(0), D(1), D(2), D(4)])
  const comidas = ['lentejas', 'curry', 'bolonesa', 'garbanzos', 'merluza', 'lentejas', 'curry']
  const cenas = ['tortilla', 'crema', 'revuelto', 'pavo', null, 'crema', 'tortilla']
  for (let d = 0; d < 14; d++) {
    const date = addDaysStr(lunes, d), dow = d % 7
    if (SALMON.has(date)) plan(date, 'comida', 'salmon')
    else plan(date, 'comida', comidas[(d + (d >= 7 ? 2 : 0)) % 7], dow === 0 || dow === 3 ? 4 : 2)
    if (dow === 5) plan(date, 'cena', null, 2, 'Cena fuera')
    else plan(date, 'cena', cenas[(d + (d >= 7 ? 3 : 0)) % 7] ?? 'revuelto', 2)
    if (dow >= 5) plan(date, 'desayuno', 'avena', 1, null, me)
  }

  /* Despensa: lo que pide el menú de los próximos 7 días con margen, salvo el salmón: justo para 3 días (3 × 400 g). */
  const LUGAR: Record<string, 'Despensa' | 'Nevera' | 'Congelador'> = {
    'Pescados y mariscos': 'Nevera', 'Carnes y embutidos': 'Nevera', Lácteos: 'Nevera', Huevos: 'Nevera', 'Verduras y hortalizas': 'Nevera', Frutas: 'Despensa',
  }
  const grupo = new Map(ALIMENTOS_BASE.map((a) => [a.name, a.grupo]))
  const datos = { recipes, ingredients, pantry: [] }
  const necesita = new Map<string, { name: string; base: string; amount: number }>()
  for (const p of plans.filter((x) => !x.cooked && x.date <= D(6))) {
    for (const n of needsOf(p, datos)) {
      const k = n.key + '|' + n.base
      const e = necesita.get(k)
      if (e) e.amount += n.amount
      else necesita.set(k, { name: n.name, base: n.base, amount: n.amount })
    }
  }
  const pantry: Row[] = []
  const A_MANO = new Set(['Salmón', 'Aceite de oliva', 'Ajo', 'Leche semidesnatada', 'Harina de trigo'])
  const PLURAL: Record<string, string> = {
    Limón: 'Limones', Cebolla: 'Cebollas', Zanahoria: 'Zanahorias', Tomate: 'Tomates', Pepino: 'Pepinos', 'Pimiento verde': 'Pimientos verdes',
    'Pimiento rojo': 'Pimientos rojos', Calabacín: 'Calabacines', Puerro: 'Puerros', Plátano: 'Plátanos',
  }
  const despensa = (name: string, quantity: number, unit: string, location: string, expires_on: string | null = null) =>
    pantry.push({ id: id(), household_id: h, name, quantity, unit, location, expires_on, updated_at: now() })
  for (const n of necesita.values()) {
    if (!['g', 'ml', 'ud', 'lata'].includes(n.base) || A_MANO.has(n.name)) continue
    const ing = ingredients.find((i) => i.name === n.name)
    const food = ing?.food_id ? foodMap.get(ing.food_id)?.name : undefined
    const g = food ? grupo.get(food) : undefined
    const loc = ['Patata', 'Cebolla', 'Ajo'].includes(n.name) ? 'Despensa' : g ? LUGAR[g] ?? 'Despensa' : 'Despensa'
    const { quantity, unit } = paraCompra(n.amount * 1.3, n.base)
    const nombre = n.base === 'ud' && n.amount > 1 ? PLURAL[n.name] ?? n.name : n.name
    despensa(nombre, quantity, unit, loc, loc === 'Nevera' ? D(5 + (pantry.length % 6)) : null)
  }
  despensa('Salmón', 1.2, 'kg', 'Nevera', D(3))
  despensa('Ajo', 2, 'ud', 'Despensa')
  despensa('Leche semidesnatada', 6, 'l', 'Despensa', D(40))
  despensa('Yogur natural', 8, 'ud', 'Nevera', D(12))
  despensa('Café molido', 500, 'g', 'Despensa')
  despensa('Pan integral', 1, 'ud', 'Despensa', D(2))
  despensa('Harina de trigo', 1, 'kg', 'Despensa')
  despensa('Nueces', 200, 'g', 'Despensa', D(90))
  despensa('Aceite de oliva', 1, 'l', 'Despensa')

  /* Perfiles de salud */
  const health_profiles: Row[] = [
    { user_id: me, household_id: h, sex: 'hombre', birth_date: '1991-04-18', height_cm: 180, activity_level: 'moderado', goal: 'perder', goal_rate_kg_week: 0.5, target_weight: 78, kcal_override: null, protein_g_per_kg: 1.8, fat_pct: 30 },
    { user_id: partner, household_id: h, sex: 'mujer', birth_date: '1993-09-02', height_cm: 165, activity_level: 'ligero', goal: 'mantener', goal_rate_kg_week: 0.25, target_weight: null, kcal_override: null, protein_g_per_kg: 1.6, fat_pct: 30 },
  ]

  /* Peso y medidas: 10 semanas */
  const body_metrics: Row[] = []
  const metric = (user_id: string, date: string, weight_kg: number | null, m: Partial<Record<string, number>> = {}) =>
    body_metrics.push({ id: id(), household_id: h, user_id, date, weight_kg, body_fat_pct: m.fat ?? null, waist_cm: m.waist ?? null, chest_cm: m.chest ?? null, hip_cm: m.hip ?? null, arm_cm: m.arm ?? null, thigh_cm: m.thigh ?? null, neck_cm: m.neck ?? null, notes: null })
  const rm = rnd(7), rp = rnd(11)
  const DIAS = 70
  for (let n = -DIAS; n <= 0; n++) {
    const t = (n + DIAS) / DIAS // 0 → 1
    if (n % 7 === 0 || n % 7 === -3 || n % 7 === -5 || n === -1) {
      const base = 86 - 4.5 * t
      const w = n === -1 ? 81.5 : r1(base + (rm() - 0.5) * 0.8)
      const medidas = n % 14 === 0 ? {
        waist: r1(96 - 6 * t + (rm() - 0.5) * 0.4), chest: r1(104 - 3 * t), hip: r1(102 - 3 * t), arm: r1(35.5 - 0.8 * t), thigh: r1(58 - 1.5 * t), neck: r1(40 - 1 * t), fat: r1(24 - 3 * t),
      } : {}
      if (n !== 0) metric(me, D(n), w, medidas)
    }
    if (n % 7 === -2 || n % 7 === -6) {
      metric(partner, D(n), r1(60 + Math.sin(n / 9) * 0.3 + (rp() - 0.5) * 0.6), n % 14 === -2 ? { waist: r1(70 + (rp() - 0.5)), chest: 88, hip: r1(96 + (rp() - 0.5) * 0.6), arm: 27, thigh: 54, neck: 32, fat: r1(26 + (rp() - 0.5) * 0.6) } : {})
    }
  }

  /* Diario de comidas: últimos 7 días de los dos */
  const food_logs: Row[] = []
  const log = (user_id: string, date: string, meal: Meal, foodName: string, grams: number) => {
    const fd = byName.get(foodName)
    if (!fd) return
    const k = grams / 100
    food_logs.push({ id: id(), household_id: h, user_id, date, meal, food_id: fd.id, name: fd.name, grams, kcal: Math.round(fd.kcal_100 * k), protein: r1(fd.protein_100 * k), carbs: r1(fd.carbs_100 * k), fat: r1(fd.fat_100 * k) })
  }
  const racion = (user_id: string, date: string, meal: Meal, recipeId: string, n: number) => {
    const r = recipes.find((x) => x.id === recipeId)!
    const rac = racionReceta(r, ingredients, foodMap)
    food_logs.push({ id: id(), household_id: h, user_id, date, meal, food_id: null, name: n === 1 ? r.name : `${r.name} (${n.toLocaleString('es-ES')} raciones)`, grams: Math.round(rac.grams * n), kcal: Math.round(rac.kcal * n), protein: r1(rac.protein * n), carbs: r1(rac.carbs * n), fat: r1(rac.fat * n) })
  }
  const COMIDA_FUERA: [string, number][][] = [
    [['Paella mixta', 350], ['Pan de barra', 40]], [['Lentejas estofadas', 350], ['Manzana', 180]],
    [['Pollo asado', 250], ['Patatas fritas', 100]], [['Macarrones con tomate', 300], ['Yogur natural', 125]],
  ]
  const CENA_FUERA: [string, number][][] = [
    [['Tortilla de patatas', 150], ['Ensalada mixta', 200]], [['Sopa de fideos', 300], ['Huevo cocido', 50]],
    [['Merluza', 150], ['Judías verdes', 200], ['Aceite de oliva', 10]], [['Pizza', 220], ['Cerveza', 330]],
  ]
  for (let n = -6; n <= 0; n++) {
    const date = D(n)
    for (const [u, f] of [[me, 1], [partner, 0.85]] as [string, number][]) {
      const mio = u === me
      if (mio) { log(u, date, 'desayuno', 'Café con leche', 200); log(u, date, 'desayuno', 'Pan integral', 60); log(u, date, 'desayuno', 'Aceite de oliva', 10); log(u, date, 'desayuno', 'Tomate', 60) }
      else { log(u, date, 'desayuno', 'Café con leche', 200); log(u, date, 'desayuno', 'Copos de avena', 40); log(u, date, 'desayuno', 'Arándanos', 60) }
      log(u, date, 'almuerzo', mio ? (n % 2 ? 'Plátano' : 'Manzana') : 'Mandarina', mio ? (n % 2 ? 120 : 180) : 160)
      if (n === 0) continue
      const pc = plans.find((p) => p.date === date && p.meal === 'comida' && p.recipe_id)
      if (pc) racion(u, date, 'comida', pc.recipe_id!, mio ? 1 : 0.8)
      else for (const [fn, g] of COMIDA_FUERA[(n + 6) % 4]) log(u, date, 'comida', fn, Math.round(g * f))
      log(u, date, 'comida', 'Pan de barra', mio ? 60 : 40)
      if (mio) { log(u, date, 'merienda', 'Yogur natural', 125); log(u, date, 'merienda', 'Nueces', 20) }
      else { log(u, date, 'merienda', 'Skyr', 150); if (n % 3 === 0) log(u, date, 'merienda', 'Bizcocho casero de yogur', 60) }
      const pn = plans.find((p) => p.date === date && p.meal === 'cena' && p.recipe_id)
      if (pn) racion(u, date, 'cena', pn.recipe_id!, mio ? 1 : 0.85)
      else for (const [fn, g] of CENA_FUERA[(n + 6) % 4]) log(u, date, 'cena', fn, Math.round(g * f))
      if (mio) log(u, date, 'cena', 'Pan de barra', 40)
      log(u, date, 'cena', n % 2 ? 'Yogur griego' : 'Mandarina', n % 2 ? 125 : 160)
      if (!mio && n % 2 === 0) log(u, date, 'snack', 'Chocolate negro 70 %', 20)
    }
  }

  return {
    foods: foods as unknown as Row[],
    recipes: recipes as unknown as Row[],
    recipe_ingredients: ingredients as unknown as Row[],
    meal_plan: plans as unknown as Row[],
    pantry_items: pantry,
    health_profiles,
    body_metrics,
    food_logs,
  }
}
