import { format, formatDistanceToNowStrict, differenceInCalendarDays, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'

const eurFmt = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' })
const eur0Fmt = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
export const eur = (n: number | null | undefined) => (n == null ? '—' : eurFmt.format(Number(n)))
export const eur0 = (n: number | null | undefined) => (n == null ? '—' : eur0Fmt.format(Number(n)))
export const num = (n: number | null | undefined, dec = 0) =>
  n == null ? '—' : Number(n).toLocaleString('es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec })

/** Fecha local 'YYYY-MM-DD' (sin el desfase de toISOString). */
export function toDateStr(d: Date) {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
export const todayStr = () => toDateStr(new Date())
export function addDaysStr(d: string, n: number) { const x = parseISO(d); x.setDate(x.getDate() + n); return toDateStr(x) }
export const parseDate = (d: string) => parseISO(d)

export const fmt = (d: string | Date, pattern: string) => format(typeof d === 'string' ? parseISO(d) : d, pattern, { locale: es })
/** 9 dic */
export const fecha = (d: string | Date | null | undefined) => (d ? fmt(d, 'd MMM') : '—')
/** 9 dic 2026 */
export const fechaA = (d: string | Date | null | undefined) => (d ? fmt(d, 'd MMM yyyy') : '—')
/** miércoles, 9 de diciembre */
export const fechaLarga = (d: string | Date) => fmt(d, "EEEE, d 'de' MMMM")
export const hora = (d: string | Date) => fmt(d, 'HH:mm')
export const mes = (d: string | Date) => fmt(d, 'MMMM yyyy')

/** Días desde hoy hasta la fecha (negativo = pasado). */
export const daysUntil = (d: string) => differenceInCalendarDays(parseISO(d), new Date())
/** «hoy», «mañana», «en 5 días», «hace 3 días» */
export function cuando(d: string) {
  const n = daysUntil(d)
  if (n === 0) return 'hoy'
  if (n === 1) return 'mañana'
  if (n === -1) return 'ayer'
  return n > 0 ? `en ${n} días` : `hace ${-n} días`
}
export const hace = (iso: string) => formatDistanceToNowStrict(parseISO(iso), { locale: es, addSuffix: true })

export const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)
