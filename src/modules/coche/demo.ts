import type { DemoCtx } from '../../demo/seed'

// Datos de ejemplo del módulo para el modo demo: { tabla: filas[] }
// Un coche con 14 meses de repostajes, su mantenimiento, sus papeles y los recordatorios
// que crearía la base (el seed no pasa por los disparadores).
export function demoCoche(ctx: DemoCtx): Record<string, Record<string, unknown>[]> {
  const { h, me, partner, day, now, id } = ctx
  // azar con semilla: el demo sale igual cada vez
  let seed = 20191234
  const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const between = (a: number, b: number) => a + (b - a) * rnd()
  const r2 = (x: number) => Math.round(x * 100) / 100
  const r3 = (x: number) => Math.round(x * 1000) / 1000

  const vid = id()
  const Y = Number(day(0).slice(0, 4))
  const vehicles = [{
    id: vid, household_id: h, name: 'El Golf', plate: '1234 KLM', brand: 'Volkswagen', model: 'Golf', year: 2019,
    fuel_type: 'gasolina', initial_km: 48000, notes: 'Aceite 5W-30 VW 504.00. Ruedas 225/45 R17, 2,5 bar delante.', created_at: now(),
  }]

  // Repostajes cada ~10 días durante 14 meses
  const stations = ['Repsol Azuqueca', 'Ballenoil Guadalajara', 'Cepsa A-2 km 42', 'Galp Alcalá', 'BP Torrejón']
  const fuel: Record<string, unknown>[] = []
  // fechas hacia atrás desde hace 2 días, para que el mes en curso tenga repostajes
  const offs: number[] = []
  for (let o = -2; o >= -425; o -= 9 + Math.round(rnd() * 3)) offs.unshift(o)
  let km = 48250, owed = 0, i = 0
  for (const d of offs) {
    const viaje = i > 0 && rnd() < 0.12
    const dist = i === 0 ? 0 : Math.round(viaje ? between(720, 910) : between(450, 640))
    const cons = viaje ? between(5.8, 6.3) : between(6.2, 7.2)
    km += dist
    owed += (dist * cons) / 100
    const price = Math.min(1.79, Math.max(1.55, 1.67 + 0.085 * Math.sin(i / 5) + between(-0.02, 0.02)))
    const partial = i > 0 && i % 8 === 5
    const liters = i === 0 ? 38.4 : partial ? r2(between(18, 24)) : r2(owed)
    owed = partial ? owed - liters : 0
    const pricePl = r3(price)
    fuel.push({
      id: id(), household_id: h, vehicle_id: vid, date: day(d), km, liters, price_per_liter: pricePl, total: r2(liters * pricePl),
      full_tank: !partial, station: stations[Math.floor(rnd() * (rnd() < 0.6 ? 2 : stations.length))],
      reason: viaje ? 'viaje' : rnd() < 0.35 ? 'trabajo' : 'diario', filled_by: rnd() < 0.6 ? me : partner, created_at: now(),
    })
    i++
  }
  const lastKm = km
  const kmAt = (off: number) => {
    const target = day(off)
    let k = 48000
    for (const f of fuel) if ((f.date as string) <= target) k = f.km as number
    return k + 40
  }

  // Mantenimiento
  const svc = (o: Record<string, unknown>): Record<string, unknown> => ({ id: id(), household_id: h, vehicle_id: vid, km: null, cost: null, workshop: null, notes: null, next_date: null, next_km: null, created_at: now(), ...o })
  const revNext = svc({ type: 'revision', date: day(-120), km: kmAt(-120), cost: 168.9, workshop: 'Talleres Hermanos Gil', notes: 'Revisión de los 65.000: aceite, filtro de aceite y de aire', next_date: day(58), next_km: lastKm + 1200 })
  const itvSvc = svc({ type: 'itv', date: day(-578), cost: 42.35, workshop: 'ITV Guadalajara', notes: 'Favorable', next_date: day(152) })
  const services = [
    svc({ type: 'revision', date: day(-418), km: kmAt(-418), cost: 236.4, workshop: 'Volkswagen Guadalajara', notes: 'Revisión oficial: aceite, filtros y líquido de frenos' }),
    svc({ type: 'revision', date: day(-305), km: kmAt(-305), cost: 89.9, workshop: 'Norauto Alcalá', notes: 'Cambio de aceite y filtro de habitáculo' }),
    svc({ type: 'neumaticos', date: day(-150), km: kmAt(-150), cost: 412, workshop: 'Euromaster', notes: '4 Michelin Primacy 4, alineado y equilibrado' }),
    revNext,
    itvSvc,
  ]

  // Papeles
  const pol = (o: Record<string, unknown>): Record<string, unknown> => ({ id: id(), household_id: h, vehicle_id: vid, provider: null, policy_number: null, start_date: null, cost: null, remind_days_before: 30, notes: null, created_at: now(), ...o })
  const seguroOld = pol({ type: 'seguro', provider: 'Mapfre', policy_number: 'AUT-0045-7781', start_date: `${Y - 1}-12-10`, end_date: `${Y}-12-10`, cost: 371.2, notes: 'Todo riesgo con franquicia de 300 €. Asistencia: 900 365 365' })
  const seguro = pol({ type: 'seguro', provider: 'Mapfre', policy_number: 'AUT-0045-7781', start_date: `${Y}-12-10`, end_date: `${Y + 1}-12-10`, cost: 386.4, notes: 'Todo riesgo con franquicia de 300 €. Asistencia: 900 365 365' })
  const itv = pol({ type: 'itv', provider: 'ITV Guadalajara', start_date: day(-578), end_date: day(152) })
  const impuesto = pol({ type: 'impuesto', provider: 'Ayuntamiento de Guadalajara', policy_number: 'IVTM 2026/018734', start_date: `${Y}-01-01`, end_date: `${Y}-12-31`, cost: 74.3 })
  const policies = [seguroOld, seguro, itv, impuesto]

  // Recordatorios equivalentes a los que crea la base al guardar
  const rem = (o: Record<string, unknown>) => ({ id: id(), household_id: h, user_id: null, body: null, done: false, created_by: me, created_at: now(), ...o })
  const body = (p: Record<string, unknown>) => [p.provider, p.policy_number ? 'nº ' + p.policy_number : null].filter(Boolean).join(' · ') || null
  const reminders = [
    rem({ title: 'Seguro de El Golf caduca', body: body(seguroOld), due_date: seguroOld.end_date, remind_days_before: 30, entity_type: 'poliza', entity_id: seguroOld.id, done: true }),
    rem({ title: 'Seguro de El Golf caduca', body: body(seguro), due_date: seguro.end_date, remind_days_before: 30, entity_type: 'poliza', entity_id: seguro.id }),
    rem({ title: 'ITV de El Golf caduca', body: body(itv), due_date: itv.end_date, remind_days_before: 30, entity_type: 'poliza', entity_id: itv.id }),
    rem({ title: 'Impuesto de El Golf caduca', body: body(impuesto), due_date: impuesto.end_date, remind_days_before: 30, entity_type: 'poliza', entity_id: impuesto.id }),
    rem({ title: 'Próxima revisión de El Golf', body: `o a los ${revNext.next_km} km`, due_date: revNext.next_date, remind_days_before: 15, entity_type: 'servicio', entity_id: revNext.id }),
    rem({ title: 'Próxima ITV de El Golf', body: null, due_date: itvSvc.next_date, remind_days_before: 15, entity_type: 'servicio', entity_id: itvSvc.id }),
  ]

  return { vehicles, fuel_logs: fuel, vehicle_services: services, vehicle_policies: policies, reminders }
}
