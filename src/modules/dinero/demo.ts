import type { DemoCtx } from '../../demo/seed'

type R = Record<string, unknown>

// Datos de ejemplo del módulo para el modo demo: { tabla: filas[] }
export function demoDinero(ctx: DemoCtx): Record<string, R[]> {
  const { me, partner, id, now } = ctx
  const cats = ctx.store.expense_categories ?? []
  const cat = (name: string) => (cats.find((c) => c.name === name)?.id as string | undefined) ?? null

  // Presupuestos en 5 categorías
  const budgets: Record<string, number> = { Supermercado: 400, Restaurantes: 160, Ocio: 90, Ropa: 100, Suscripciones: 35 }
  for (const c of cats) if (typeof c.name === 'string' && budgets[c.name] != null) c.monthly_budget = budgets[c.name]

  // Aleatorio con semilla: la demo sale igual cada vez
  let seed = 20261209
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }
  const between = (a: number, b: number) => a + rnd() * (b - a)
  const r2 = (n: number) => Math.round(n * 100) / 100

  const today = new Date(); today.setHours(12, 0, 0, 0)
  const ds = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const todayS = ds(today)
  const dmy = (y: number, m: number, d: number) => ds(new Date(y, m, d, 12))
  const lastDay = (y: number, m: number) => new Date(y, m + 1, 0, 12).getDate()
  const addD = (s: string, n: number) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ds(d) }

  const bills: R[] = []
  const expenses: R[] = []
  const exp = (o: { amount: number; date: string; description: string; cat: string | null; paid_by: string | null; split?: 'compartido' | 'personal'; adj?: boolean; bill_id?: string | null }) => {
    expenses.push({
      id: id(), household_id: ctx.h, category_id: o.cat, amount: r2(o.amount), date: o.date, description: o.description,
      paid_by: o.paid_by, split: o.split ?? 'compartido', is_adjustment: o.adj ?? false, bill_id: o.bill_id ?? null,
      created_by: o.paid_by ?? me, created_at: now(),
    })
  }
  const bill = (o: { cat: string; supplier: string; concept: string; amount: number; issue: string; ps: string | null; pe: string | null; cons: number | null; unit: string | null; paid_by: string; dueDays?: number }) => {
    if (o.issue > todayS) return
    const due = addD(o.issue, o.dueDays ?? 15)
    const paid = due < todayS // las que aún no han vencido, sin pagar: salen en «Por pagar»
    const bid = id()
    const catId = cat(o.cat)
    bills.push({
      id: bid, household_id: ctx.h, category_id: catId, supplier: o.supplier, concept: o.concept, amount: r2(o.amount),
      issue_date: o.issue, period_start: o.ps, period_end: o.pe, due_date: due, consumption: o.cons, consumption_unit: o.unit,
      paid, paid_by: o.paid_by, notes: null, created_by: o.paid_by, created_at: now(),
    })
    exp({ amount: o.amount, date: o.issue, description: `${o.supplier} · ${o.concept}`, cat: catId, paid_by: o.paid_by, bill_id: bid })
  }

  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
  // kWh de luz y gas por mes de consumo (ene…dic): más en invierno; la luz también en verano por el aire
  const LUZ = [380, 345, 290, 240, 220, 275, 365, 395, 290, 240, 300, 370]
  const GAS = [920, 840, 610, 380, 210, 120, 95, 90, 140, 330, 640, 860]

  // 12 meses de facturas: la de cada mes cubre el mes anterior
  for (let k = 11; k >= 0; k--) {
    const base = new Date(today.getFullYear(), today.getMonth() - k, 1, 12)
    const y = base.getFullYear(), m = base.getMonth()
    const prev = new Date(y, m - 1, 1, 12)
    const py = prev.getFullYear(), pm = prev.getMonth()
    const ps = dmy(py, pm, 1), pe = dmy(py, pm, lastDay(py, pm))
    const pName = MES[pm]

    bill({ cat: 'Alquiler / hipoteca', supplier: 'Alquiler piso', concept: `Mensualidad de ${MES[m]}`, amount: 850, issue: dmy(y, m, 1), ps: dmy(y, m, 1), pe: dmy(y, m, lastDay(y, m)), cons: null, unit: null, paid_by: m % 2 ? partner : me, dueDays: 5 })
    bill({ cat: 'Internet y móvil', supplier: 'Digi', concept: `Fibra y móviles ${pName}`, amount: 35, issue: dmy(y, m, 3), ps, pe, cons: null, unit: null, paid_by: partner })

    const kwh = Math.round(LUZ[pm] * between(0.94, 1.06))
    bill({ cat: 'Luz', supplier: 'Iberdrola', concept: `Electricidad ${pName}`, amount: 7.4 + kwh * between(0.192, 0.212), issue: dmy(y, m, 6), ps, pe, cons: kwh, unit: 'kWh', paid_by: partner, dueDays: 20 })

    const gkwh = Math.round(GAS[pm] * between(0.93, 1.07))
    bill({ cat: 'Gas', supplier: 'Naturgy', concept: `Gas natural ${pName}`, amount: 6.9 + gkwh * between(0.081, 0.089), issue: dmy(y, m, 9), ps, pe, cons: gkwh, unit: 'kWh', paid_by: partner, dueDays: 20 })

    bill({ cat: 'Comunidad', supplier: 'Comunidad de propietarios', concept: `Cuota de ${MES[m]}`, amount: 65, issue: dmy(y, m, 2), ps: null, pe: null, cons: null, unit: null, paid_by: me, dueDays: 10 })

    // Agua: bimestral, en los meses pares, por los dos meses anteriores
    if (m % 2 === 1) {
      const a = new Date(y, m - 2, 1, 12)
      const m3 = Math.round(between(13, 18) * 10) / 10
      bill({ cat: 'Agua', supplier: 'Canal de Isabel II', concept: `Agua ${MES[a.getMonth()]}–${pName}`, amount: 9.8 + m3 * 1.86, issue: dmy(y, m, 12), ps: dmy(a.getFullYear(), a.getMonth(), 1), pe, cons: m3, unit: 'm³', paid_by: me, dueDays: 25 })
    }
  }
  // ~6 meses de gastos del día a día
  const ini = new Date(today); ini.setDate(ini.getDate() - 182)
  const who = () => (rnd() < 0.5 ? me : partner)
  const SUPER = ['Mercadona', 'Mercadona', 'Lidl', 'Carrefour', 'Alcampo']
  const REST = ['Cena en La Tagliatella', 'Sushi en Kirei', 'Tapas en La Musa', 'Hamburguesas Goiko', 'Menú del día', 'Brunch en Federal']
  for (let d = new Date(ini); ds(d) <= todayS; d.setDate(d.getDate() + 1)) {
    const s = ds(d), dow = d.getDay(), dom = d.getDate()
    if (dow === 6) exp({ amount: between(62, 118), date: s, description: SUPER[Math.floor(rnd() * SUPER.length)], cat: cat('Supermercado'), paid_by: who() })
    if (dow === 3 && rnd() < 0.6) exp({ amount: between(12, 34), date: s, description: 'Mercadona', cat: cat('Supermercado'), paid_by: who() })
    if ((dow === 5 || dow === 0) && rnd() < 0.42) exp({ amount: between(28, 74), date: s, description: REST[Math.floor(rnd() * REST.length)], cat: cat('Restaurantes'), paid_by: who() })
    if (dow === 2 && rnd() < 0.3) exp({ amount: between(9, 14), date: s, description: 'Comida con compañeros', cat: cat('Restaurantes'), paid_by: who(), split: 'personal' })
    if (dow === 6 && rnd() < 0.35) exp({ amount: rnd() < 0.5 ? 18.6 : 22, date: s, description: rnd() < 0.6 ? 'Cine Yelmo' : 'Teatro', cat: cat('Ocio'), paid_by: who() })
    if (dom === 4) exp({ amount: 13.99, date: s, description: 'Netflix', cat: cat('Suscripciones'), paid_by: me })
    if (dom === 11) exp({ amount: 14.99, date: s, description: 'Spotify Duo', cat: cat('Suscripciones'), paid_by: partner })
    if (dom === 20) exp({ amount: 2.99, date: s, description: 'iCloud 200 GB', cat: cat('Suscripciones'), paid_by: me, split: 'personal' })
    if (dom === 15 && rnd() < 0.7) exp({ amount: between(8, 26), date: s, description: 'Farmacia', cat: cat('Salud'), paid_by: who() })
  }
  const dia = (n: number) => addD(todayS, -n)
  // Sueltos: ropa (personal), hogar, regalos, un viaje, un concierto
  exp({ amount: 59.95, date: dia(160), description: 'Zara', cat: cat('Ropa'), paid_by: partner, split: 'personal' })
  exp({ amount: 89.9, date: dia(120), description: 'Zapatillas Decathlon', cat: cat('Ropa'), paid_by: me, split: 'personal' })
  exp({ amount: 45.5, date: dia(64), description: 'Mango', cat: cat('Ropa'), paid_by: partner, split: 'personal' })
  exp({ amount: 112.0, date: dia(12), description: 'Abrigo Uniqlo', cat: cat('Ropa'), paid_by: me, split: 'personal' })
  exp({ amount: 134.8, date: dia(140), description: 'Ikea (estantería y cojines)', cat: cat('Hogar'), paid_by: me })
  exp({ amount: 39.9, date: dia(33), description: 'Lámpara Amazon', cat: cat('Hogar'), paid_by: me })
  exp({ amount: 48.0, date: dia(150), description: 'Regalo cumpleaños Laura', cat: cat('Regalos'), paid_by: partner })
  exp({ amount: 65.0, date: dia(41), description: 'Boda de Jorge (cuenta)', cat: cat('Regalos'), paid_by: me })
  exp({ amount: 32.5, date: dia(5), description: 'Regalo amigo invisible', cat: cat('Regalos'), paid_by: partner, split: 'personal' })
  exp({ amount: 92.0, date: dia(76), description: 'Concierto Vetusta Morla', cat: cat('Ocio'), paid_by: partner })
  exp({ amount: 238.4, date: dia(103), description: 'Vuelos a Lisboa', cat: cat('Viajes'), paid_by: me })
  exp({ amount: 372.0, date: dia(97), description: 'Hotel en Lisboa (3 noches)', cat: cat('Viajes'), paid_by: partner })
  exp({ amount: 86.3, date: dia(96), description: 'Cenas en Lisboa', cat: cat('Viajes'), paid_by: me })
  // Un ajuste: devolución de la lámpara (la cobra quien la pagó)
  exp({ amount: -39.9, date: dia(26), description: 'Devolución lámpara Amazon', cat: cat('Hogar'), paid_by: me, adj: true })

  return { bills, expenses }
}
