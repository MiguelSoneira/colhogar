// Genera supabase/seed/alimentos.sql con los alimentos base (src/modules/nutricion/alimentos-base.ts).
//
// Uso:
//     node --experimental-strip-types scripts/alimentos_sql.mjs
//
// Solo escribe INSERT INTO public.foods con household_id null y source 'base'.
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const origen = resolve(raiz, 'src/modules/nutricion/alimentos-base.ts')
const salida = resolve(raiz, 'supabase/seed/alimentos.sql')

const { ALIMENTOS_BASE } = await import(pathToFileURL(origen).href)

const txt = (v) => (v == null ? 'null' : `'${String(v).replace(/'/g, "''")}'`)
const n = (v) => (v == null ? 'null' : String(Number(v)))

const columnas = ['household_id', 'name', 'brand', 'barcode', 'kcal_100', 'protein_100', 'carbs_100', 'fat_100', 'fiber_100', 'portion_g', 'portion_name', 'source']
const filas = ALIMENTOS_BASE.map((a) =>
  `  (null, ${txt(a.name)}, null, null, ${n(a.kcal_100)}, ${n(a.protein_100)}, ${n(a.carbs_100)}, ${n(a.fat_100)}, ${n(a.fiber_100)}, ${n(a.portion_g)}, ${txt(a.portion_name)}, 'base')`)

const sql = [
  '-- Alimentos base por 100 g (valores de referencia BEDCA / USDA), generado por scripts/alimentos_sql.mjs',
  `-- ${ALIMENTOS_BASE.length} alimentos. No editar a mano: cambiar src/modules/nutricion/alimentos-base.ts y regenerar.`,
  '',
  `INSERT INTO public.foods (${columnas.join(', ')}) VALUES`,
  filas.join(',\n') + ';',
  '',
].join('\n')

mkdirSync(dirname(salida), { recursive: true })
writeFileSync(salida, sql, 'utf8')
console.log(`${ALIMENTOS_BASE.length} alimentos → ${salida}`)
