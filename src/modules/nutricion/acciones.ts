// Acciones del menú: cargar datos, cocinar y llevar a la compra
import { api } from '../../lib/api'
import type { MealPlan } from '../../lib/types'
import { intenta, confirmar, toast } from '../../ui'
import { aLaCompra, cantidad, cocinar, needsOf, type Datos, type Need } from './calculo'

export async function cargarDatos(): Promise<Datos> {
  const [recipes, ingredients, pantry] = await Promise.all([
    api.list('recipes', { order: [['name', 'asc']] }), api.list('recipe_ingredients'), api.list('pantry_items'),
  ])
  return { recipes, ingredients, pantry }
}

export const textoFaltas = (fs: Need[]) => fs.map((n) => `${n.name.toLowerCase()} ${cantidad(n.amount, n.base)}`).join(', ')

export async function anadirFaltas(fs: Need[]) {
  const n = await intenta(() => aLaCompra(fs))
  if (n) toast(n === 1 ? 'Añadido a la compra' : `${n} artículos añadidos a la compra`)
}

/** Marca o desmarca un plato como cocinado. Al marcarlo, descuenta de la despensa. */
export async function alternarCocinado(plan: MealPlan) {
  if (plan.cooked) {
    if (!(await confirmar('¿Desmarcar como cocinado?', { detail: 'La despensa no se repone sola.', ok: 'Desmarcar' }))) return
    await intenta(() => api.update('meal_plan', plan.id, { cooked: false }), 'Desmarcado')
    return
  }
  const d = await cargarDatos()
  const needs = needsOf(plan, d)
  if (needs.length && !(await confirmar('¿Marcar como cocinado?', { detail: `Se descuenta de la despensa: ${textoFaltas(needs)}.`, ok: 'Cocinado' }))) return
  await intenta(() => cocinar(plan, d), needs.length ? 'Cocinado. Despensa al día' : 'Cocinado')
}
