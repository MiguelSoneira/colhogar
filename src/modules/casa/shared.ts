// Piezas comunes del módulo Casa: pestañas, categorías, unidades y el intérprete del «añadir rápido».
import { ShoppingCart, Sparkles, Package } from 'lucide-react'
import type { PantryItem } from '../../lib/types'

export const TABS = [
  { to: '/casa', label: 'Compra', icon: ShoppingCart, end: true },
  { to: '/casa/tareas', label: 'Tareas y limpieza', icon: Sparkles },
  { to: '/casa/despensa', label: 'Despensa', icon: Package },
]

/* ───────── Categorías de la compra ───────── */
export const CATEGORIAS: { name: string; emoji: string; words: string[] }[] = [
  { name: 'Fruta y verdura', emoji: '🥬', words: ['manzana', 'pera', 'platano', 'naranja', 'mandarina', 'limon', 'lima', 'fresa', 'uva', 'kiwi', 'melon', 'sandia', 'piña', 'pina', 'mango', 'aguacate', 'melocoton', 'cereza', 'fruta', 'tomate', 'lechuga', 'cebolla', 'cebolleta', 'ajo', 'patata', 'zanahoria', 'pimiento', 'pepino', 'calabacin', 'berenjena', 'brocoli', 'coliflor', 'espinaca', 'acelga', 'judia verde', 'puerro', 'champiñon', 'champinon', 'seta', 'calabaza', 'rucula', 'canonigo', 'perejil', 'cilantro', 'albahaca', 'verdura', 'ensalada', 'boniato', 'apio', 'alcachofa', 'esparrago', 'jengibre'] },
  { name: 'Carne y pescado', emoji: '🥩', words: ['pollo', 'pechuga', 'muslo', 'ternera', 'cerdo', 'lomo', 'filete', 'carne', 'picada', 'hamburguesa', 'salchicha', 'chorizo', 'jamon', 'pavo', 'cordero', 'costilla', 'bacon', 'panceta', 'fiambre', 'salchichon', 'fuet', 'morcilla', 'pescado', 'merluza', 'salmon', 'atun fresco', 'bacalao', 'dorada', 'lubina', 'sardina', 'boqueron', 'gamba', 'langostino', 'mejillon', 'calamar', 'sepia', 'pulpo', 'rape', 'emperador', 'surimi'] },
  { name: 'Lácteos y huevos', emoji: '🥛', words: ['leche', 'yogur', 'yogurt', 'queso', 'mantequilla', 'nata', 'huevo', 'kefir', 'cuajada', 'natilla', 'flan', 'requeson', 'mozzarella', 'margarina', 'batido'] },
  { name: 'Panadería', emoji: '🥖', words: ['pan', 'barra', 'baguette', 'chapata', 'molde', 'bollo', 'bolleria', 'croissant', 'magdalena', 'tostada', 'biscote', 'picos', 'regaña', 'tortilla de trigo', 'wrap', 'bizcocho', 'napolitana', 'donut'] },
  { name: 'Congelados', emoji: '🧊', words: ['congelado', 'congelada', 'helado', 'pizza', 'hielo', 'croqueta', 'varitas', 'empanadilla', 'guisante', 'menestra', 'lasaña'] },
  { name: 'Bebidas', emoji: '🧃', words: ['agua', 'zumo', 'refresco', 'cola', 'coca cola', 'fanta', 'cerveza', 'vino', 'cava', 'tinto', 'gaseosa', 'tonica', 'cafe', 'te', 'infusion', 'manzanilla', 'bebida', 'isotonica', 'sidra', 'vermut'] },
  { name: 'Limpieza', emoji: '🧽', words: ['detergente', 'suavizante', 'lejia', 'friegasuelos', 'lavavajillas', 'fairy', 'estropajo', 'bayeta', 'fregona', 'bolsas de basura', 'bolsa de basura', 'limpiador', 'multiusos', 'limpiacristales', 'quitagrasas', 'papel de cocina', 'servilleta', 'ambientador', 'pastillas lavavajillas', 'abrillantador', 'guantes', 'insecticida', 'aluminio', 'papel film', 'film'] },
  { name: 'Higiene', emoji: '🧴', words: ['papel higienico', 'champu', 'gel', 'jabon', 'desodorante', 'pasta de dientes', 'dentifrico', 'cepillo', 'colutorio', 'compresa', 'tampon', 'cuchilla', 'maquinilla', 'crema', 'toallita', 'pañuelo', 'panuelo', 'algodon', 'bastoncillo', 'protector solar', 'acondicionador', 'mascarilla', 'seda dental', 'pañal', 'panal'] },
  { name: 'Mascotas', emoji: '🐾', words: ['pienso', 'arena gato', 'arena', 'comida gato', 'comida perro', 'gato', 'perro', 'snack perro', 'chuche perro', 'antiparasitario', 'mascota'] },
  { name: 'Despensa', emoji: '🥫', words: ['arroz', 'pasta', 'macarron', 'espagueti', 'fideo', 'harina', 'azucar', 'sal', 'aceite', 'vinagre', 'legumbre', 'lenteja', 'garbanzo', 'alubia', 'judia', 'atun', 'sardinilla', 'conserva', 'tomate frito', 'tomate triturado', 'salsa', 'mayonesa', 'ketchup', 'mostaza', 'especia', 'pimienta', 'oregano', 'pimenton', 'caldo', 'galleta', 'cereal', 'avena', 'muesli', 'chocolate', 'cacao', 'colacao', 'nocilla', 'mermelada', 'miel', 'frutos secos', 'almendra', 'nuez', 'pipas', 'patatas fritas', 'aceituna', 'pepinillo', 'levadura', 'pure', 'quinoa', 'cuscus', 'tomate seco', 'gazpacho', 'crema de verduras'] },
]
export const OTROS = 'Otros'
export const CAT_NAMES = [...CATEGORIAS.map((c) => c.name), OTROS]
export const catEmoji = (name: string) => CATEGORIAS.find((c) => c.name === name)?.emoji ?? '🛒'

/** Minúsculas y sin tildes (la ñ se mantiene). */
export function norm(s: string) {
  return s.toLowerCase().replace(/ñ/g, '\u0001').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\u0001/g, 'ñ').replace(/\s+/g, ' ').trim()
}

// Frases más largas primero, para que «tomate frito» gane a «tomate» y «papel higiénico» a «papel».
const KEYWORDS = CATEGORIAS.flatMap((c) => c.words.map((w) => ({ w: norm(w), cat: c.name }))).sort((a, b) => b.w.length - a.w.length)
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const KW_RE = KEYWORDS.map((k) => ({ re: new RegExp(`(^|[^a-zñ])${escapeRe(k.w)}(s|es)?($|[^a-zñ])`), cat: k.cat }))

/** Categoría por palabras clave; si no encaja nada, «Otros». */
export function guessCategory(name: string) {
  const n = norm(name)
  return KW_RE.find((k) => k.re.test(n))?.cat ?? OTROS
}

/** Dónde se guarda en casa lo que se compra de cada categoría. */
export function locationFor(category: string): PantryItem['location'] {
  if (category === 'Congelados') return 'Congelador'
  if (category === 'Lácteos y huevos' || category === 'Carne y pescado') return 'Nevera'
  return 'Despensa'
}

/* ───────── Unidades ───────── */
export const UNITS = ['ud', 'kg', 'g', 'l', 'ml', 'paquete', 'bote', 'lata', 'bolsa', 'botella', 'brick', 'caja', 'docena', 'malla', 'pack']
const UNIT_ALIAS: Record<string, string> = {
  ud: 'ud', uds: 'ud', u: 'ud', unidad: 'ud', unidades: 'ud', x: 'ud',
  kg: 'kg', kgs: 'kg', kilo: 'kg', kilos: 'kg', g: 'g', gr: 'g', grs: 'g', gramo: 'g', gramos: 'g',
  l: 'l', lt: 'l', lts: 'l', litro: 'l', litros: 'l', ml: 'ml', cl: 'cl',
  paquete: 'paquete', paquetes: 'paquete', paq: 'paquete', bote: 'bote', botes: 'bote', lata: 'lata', latas: 'lata',
  bolsa: 'bolsa', bolsas: 'bolsa', botella: 'botella', botellas: 'botella', brick: 'brick', bricks: 'brick',
  caja: 'caja', cajas: 'caja', docena: 'docena', docenas: 'docena', malla: 'malla', mallas: 'malla', pack: 'pack', packs: 'pack',
}
const UNIT_RE = Object.keys(UNIT_ALIAS).sort((a, b) => b.length - a.length).join('|')
const NUM = '(\\d+(?:[.,]\\d+)?|(?:media|medio|una|uno|un|dos|tres|cuatro|cinco|seis)(?=\\s))'
const WORDNUM: Record<string, number> = { media: 0.5, medio: 0.5, un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6 }
const toNum = (s: string) => WORDNUM[s] ?? Number(s.replace(',', '.'))

/** «2 kg patatas», «patatas 2kg», «3 yogures», «leche» → { name, quantity, unit } (unit null si no se dijo). */
export function parseQuick(raw: string): { name: string; quantity: number; unit: string | null } {
  const text = raw.trim().replace(/\s+/g, ' ')
  const fix = (q: string, u: string | undefined, name: string) => {
    let quantity = toNum(q.toLowerCase())
    let unit = u ? UNIT_ALIAS[u.toLowerCase()] ?? null : null
    if (unit === 'cl') { unit = 'ml'; quantity *= 10 }
    if (u?.toLowerCase() === 'x') unit = null
    return { name: cap(name.replace(/^de\s+/i, '').trim()), quantity: quantity > 0 ? quantity : 1, unit }
  }
  let m = text.match(new RegExp(`^${NUM}\\s*(?:(${UNIT_RE})\\.?(?=\\s|$))?\\s*(.+)$`, 'i'))
  if (m && m[3] && !/^\d/.test(m[3])) return fix(m[1], m[2], m[3])
  m = text.match(new RegExp(`^(.+?)\\s+(?:x\\s*)?${NUM.replace('(?=\\s)', '(?=$)')}\\s*(${UNIT_RE})?\\.?$`, 'i'))
  if (m && /\d/.test(m[2])) return fix(m[2], m[3], m[1])
  return { name: cap(text), quantity: 1, unit: null }
}

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)

/** «2 kg», «1,5 l», «3 ud» */
export function cantidad(q: number, unit: string) {
  const n = Number(q).toLocaleString('es-ES', { maximumFractionDigits: 2 })
  return `${n} ${unit}`
}
/** Unidad a la que se refiere el precio: gramos y mililitros se pagan por kilo y por litro. */
export const priceUnit = (unit: string) => (unit === 'g' ? 'kg' : unit === 'ml' ? 'l' : unit)
/** Precio de la línea: precio unitario × cantidad (g y ml, en kilos y litros). */
export function lineTotal(price: number | null, quantity: number, unit: string) {
  if (price == null) return null
  const q = unit === 'g' || unit === 'ml' ? quantity / 1000 : quantity
  return Math.round(price * q * 100) / 100
}
/** Paso de los botones − / + según la unidad. */
export const stepFor = (unit: string) => (unit === 'g' || unit === 'ml' ? 100 : unit === 'kg' || unit === 'l' ? 0.5 : 1)

/** Número escrito con coma o punto; vacío → null. */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}
export const numInput = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))

// Marca de «turnar tras hacerla»: la tabla chores no tiene columna propia, así que viaja en las notas.
export const TURNO = '#turno'
export const hasTurno = (notes: string | null) => !!notes && notes.includes(TURNO)
export const cleanNotes = (notes: string | null) => (notes ?? '').replace(TURNO, '').trim()
export const withTurno = (notes: string, on: boolean) => {
  const n = notes.replace(TURNO, '').trim()
  return on ? (n ? `${n} ${TURNO}` : TURNO) : n || null
}
