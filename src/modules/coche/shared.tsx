// Piezas comunes del módulo Coche: coche elegido, datos del coche y apunte en gastos.
import { createContext, useContext } from 'react'
import { api, useList } from '../../lib/api'
import type { Vehicle } from '../../lib/types'

export interface CocheCtx {
  vehicle: Vehicle
  vehicles: Vehicle[]
  setVehicleId: (id: string) => void
}
export const Ctx = createContext<CocheCtx | null>(null)
export const useCoche = () => useContext(Ctx)!

/** Repostajes, mantenimiento y papeles del coche elegido (se recargan solos). */
export function useCarData(vid: string) {
  const fuel = useList('fuel_logs', { where: [['vehicle_id', 'eq', vid]], order: [['date', 'asc'], ['km', 'asc']] }, [vid])
  const services = useList('vehicle_services', { where: [['vehicle_id', 'eq', vid]], order: [['date', 'desc']] }, [vid])
  const policies = useList('vehicle_policies', { where: [['vehicle_id', 'eq', vid]], order: [['end_date', 'desc']] }, [vid])
  return { fuel, services, policies, loading: fuel.loading || services.loading || policies.loading }
}

/** Crea el gasto en Dinero con la categoría «Coche» (si existe). */
export async function addCarExpense(e: { amount: number; date: string; description: string; paid_by: string | null }) {
  const cats = await api.list('expense_categories', { where: [['name', 'ilike', 'coche']], limit: 1 })
  await api.insert('expenses', { category_id: cats[0]?.id ?? null, amount: e.amount, date: e.date, description: e.description, paid_by: e.paid_by, split: 'compartido' })
}

/** Estilo común de las ayudas de los gráficos. */
export const tooltipStyle = {
  contentStyle: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, boxShadow: 'var(--shadow)', fontSize: '.85rem' },
  labelStyle: { color: 'var(--text-2)', fontWeight: 650 },
  itemStyle: { color: 'var(--text)' },
}
export const axisProps = { stroke: 'var(--text-3)', fontSize: 12, tickLine: false, axisLine: false } as const

/** Como Field, pero sin <label>: para interruptores, chips y selectores de persona (un <label> los pulsaría dos veces). */
export function Group({ label, hint, children }: { label?: React.ReactNode; hint?: React.ReactNode; children: React.ReactNode }) {
  return <div className="field full">{label && <span className="lbl">{label}</span>}{children}{hint && <span className="hint">{hint}</span>}</div>
}
