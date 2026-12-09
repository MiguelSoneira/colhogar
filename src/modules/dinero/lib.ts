// Utilidades del módulo Dinero: céntimos, meses, iconos, saldo y el vínculo factura → gasto.
import {
  Zap, Flame, Droplets, Wifi, Home, Building, Shield, ShoppingCart, Utensils, Car, Ticket, HeartPulse, Shirt, Sofa,
  Repeat, Gift, Plane, Wallet, PiggyBank, Baby, PawPrint, GraduationCap, Dumbbell, Smartphone, Coffee, BookOpen, Fuel, Receipt,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { api } from '../../lib/api'
import { toDateStr } from '../../lib/format'
import type { Bill, Expense, ExpenseCategory } from '../../lib/types'

/* ───────── Dinero en céntimos (todo se suma en enteros para cuadrar al céntimo) ───────── */
export const cts = (n: number | null | undefined) => Math.round(Number(n ?? 0) * 100)
export const fromCts = (c: number) => c / 100
export function sumCts<T>(rows: T[], f: (r: T) => number | null | undefined) {
  let t = 0
  for (const r of rows) t += cts(f(r))
  return t
}
/** «34,20» o «34.20» → 34.2 (null si no es un número) */
export function parseImporte(s: string): number | null {
  const t = s.trim().replace(/\s|€/g, '')
  if (!t) return null
  const norm = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t
  const n = Number(norm)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null
}
/** 34.2 → «34,20» para rellenar un campo */
export const importeTexto = (n: number | null | undefined) => (n == null ? '' : Math.abs(n).toFixed(2).replace('.', ','))

/* ───────── Meses ───────── */
export const monthKey = (d: string) => d.slice(0, 7)
export const thisMonth = () => toDateStr(new Date()).slice(0, 7)
export function addMonths(key: string, n: number) {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
export function monthsBetween(a: string, b: string) {
  const [ya, ma] = a.split('-').map(Number), [yb, mb] = b.split('-').map(Number)
  return (yb - ya) * 12 + (mb - ma)
}
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
export const mesNombre = (key: string) => { const [y, m] = key.split('-').map(Number); return `${MESES[m - 1]} ${y}` }
export const mesCorto = (key: string) => { const [y, m] = key.split('-').map(Number); return `${MESES_C[m - 1]} ${String(y).slice(2)}` }
export const mesSolo = (key: string) => MESES[Number(key.split('-')[1]) - 1]

/* ───────── Iconos de categoría (nombres lucide en kebab-case) ───────── */
export const ICONS: Record<string, LucideIcon> = {
  zap: Zap, flame: Flame, droplets: Droplets, wifi: Wifi, home: Home, building: Building, shield: Shield,
  'shopping-cart': ShoppingCart, utensils: Utensils, car: Car, ticket: Ticket, 'heart-pulse': HeartPulse, shirt: Shirt,
  sofa: Sofa, repeat: Repeat, gift: Gift, plane: Plane, wallet: Wallet, 'piggy-bank': PiggyBank, baby: Baby,
  'paw-print': PawPrint, 'graduation-cap': GraduationCap, dumbbell: Dumbbell, smartphone: Smartphone, coffee: Coffee,
  'book-open': BookOpen, fuel: Fuel, receipt: Receipt,
}
export const iconOf = (name: string | null | undefined): LucideIcon => (name && ICONS[name]) || Wallet
export const CAT_COLORS = [
  '#f59e0b', '#ef4444', '#0ea5e9', '#6366f1', '#334155', '#64748b', '#0f766e', '#22c55e',
  '#f97316', '#3b82f6', '#a855f7', '#10b981', '#ec4899', '#eab308', '#8b5cf6', '#e11d48', '#06b6d4', '#94a3b8',
]
export const SIN_CAT = { name: 'Sin categoría', color: '#94a3b8', icon: 'wallet' }

/** Unidad de consumo sugerida por el nombre del suministro */
export function unidadSugerida(catName: string | undefined) {
  const n = (catName ?? '').toLowerCase()
  if (n.includes('luz') || n.includes('electric') || n.includes('gas')) return 'kWh'
  if (n.includes('agua')) return 'm³'
  return ''
}
export const UNIDADES = ['kWh', 'm³', 'l', 'GB', 'min']

/* ───────── Saldo entre los dos ───────── */
// Un gasto compartido se reparte al 50 %. Los personales y los pagados por «los dos» (paid_by null) no entran.
// Saldar crea dos ajustes que se anulan en el gasto total (+D lo paga quien debía, −D quien cobra): el saldo se mueve D exacto.
export const SALDO = 'Saldo entre los dos'
export const esSaldo = (e: Expense) => e.is_adjustment && !e.category_id && e.description.startsWith(SALDO)

/** Céntimos que `other` le debe a `me` (negativo: me toca pagar a mí). Se trunca el medio céntimo. */
export function saldoCts(expenses: Expense[], me: string, other: string) {
  let diff = 0
  for (const e of expenses) {
    if (e.split !== 'compartido' || !e.paid_by) continue
    if (e.paid_by === me) diff += cts(e.amount)
    else if (e.paid_by === other) diff -= cts(e.amount)
  }
  return Math.sign(diff) * Math.trunc(Math.abs(diff) / 2)
}

export async function saldar(debtor: string, creditor: string, cents: number, debtorName: string, creditorName: string) {
  const D = cents / 100
  const date = toDateStr(new Date())
  await api.insertMany('expenses', [
    { amount: D, date, description: `${SALDO}: ${debtorName} paga a ${creditorName}`, paid_by: debtor, split: 'compartido', is_adjustment: true, category_id: null, bill_id: null },
    { amount: -D, date, description: `${SALDO}: ${creditorName} cobra de ${debtorName}`, paid_by: creditor, split: 'compartido', is_adjustment: true, category_id: null, bill_id: null },
  ])
}

/* ───────── Factura ↔ gasto vinculado ───────── */
export function billDescription(b: Pick<Bill, 'supplier' | 'concept'>, catName?: string) {
  const parts = [b.supplier?.trim(), b.concept?.trim()].filter(Boolean)
  return parts.length ? parts.join(' · ') : `Factura de ${(catName ?? 'casa').toLowerCase()}`
}

/** Guarda la factura y crea o actualiza su gasto (misma categoría, importe, fecha y pagador; compartido). */
export async function saveBill(id: string | null, patch: Partial<Bill>, cats: ExpenseCategory[]) {
  const bill = id ? await api.update('bills', id, patch) : await api.insert('bills', patch)
  if (!bill) throw new Error('No se pudo guardar la factura')
  await syncExpense(bill, cats)
  return bill
}
export async function syncExpense(bill: Bill, cats: ExpenseCategory[]) {
  const catName = cats.find((c) => c.id === bill.category_id)?.name
  const exp = {
    category_id: bill.category_id, amount: bill.amount, date: bill.issue_date, description: billDescription(bill, catName),
    paid_by: bill.paid_by, split: 'compartido' as const, is_adjustment: false, bill_id: bill.id,
  }
  const linked = await api.list('expenses', { where: [['bill_id', 'eq', bill.id]] })
  if (linked.length) {
    await api.update('expenses', linked[0].id, exp)
    // Si por lo que sea hubiera duplicados, solo queda uno: la factura cuenta una vez.
    for (const extra of linked.slice(1)) await api.remove('expenses', extra.id)
  } else {
    await api.insert('expenses', exp)
  }
}
export async function deleteBill(id: string) {
  await api.removeWhere('expenses', [['bill_id', 'eq', id]])
  const att = await api.list('attachments', { where: [['entity_type', 'eq', 'factura'], ['entity_id', 'eq', id]] })
  for (const a of att) await api.removeFile(a.storage_path).catch(() => undefined)
  if (att.length) await api.removeWhere('attachments', [['entity_type', 'eq', 'factura'], ['entity_id', 'eq', id]])
  await api.remove('bills', id)
}

/** Tooltip de recharts con los colores del tema */
export const tooltipStyle = {
  contentStyle: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, boxShadow: 'var(--shadow)', fontSize: '.85rem', color: 'var(--text)' },
  labelStyle: { color: 'var(--text-2)', fontWeight: 700, marginBottom: 4 },
  itemStyle: { color: 'var(--text)', padding: 0 },
  cursor: { fill: 'var(--surface-2)' },
}
