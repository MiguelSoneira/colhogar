import type { DemoCtx } from '../../demo/seed'

// Datos de ejemplo del calendario: eventos, vacaciones y días de oficina de los dos.
export function demoCalendario(ctx: DemoCtx): Record<string, Record<string, unknown>[]> {
  const { h, me, partner, day, now, id, store } = ctx
  const cat = (name: string) => (store.event_categories ?? []).find((c) => c.name === name)?.id ?? null
  const iso = (d: string, t = '12:00') => new Date(`${d}T${t}:00`).toISOString()
  const withYear = (d: string, y: number) => `${y}${d.slice(4)}`
  const created = now()

  type E = {
    title: string; d: number; t?: string; t2?: string; end?: number; who: 'yo' | 'pareja' | 'los2'; cat: string
    loc?: string; rec?: 'anual' | 'mensual' | 'semanal'; secret?: boolean; story?: string; aviso?: number; desc?: string; year?: number
  }
  const ev: E[] = [
    { title: 'Cumpleaños de mamá', d: 12, who: 'yo', cat: 'Cumpleaños', rec: 'anual', year: 1962, aviso: 7, desc: 'Le hace ilusión una planta para la terraza.' },
    { title: 'Nuestro aniversario', d: 34, who: 'los2', cat: 'Aniversario', rec: 'anual', year: 2019, aviso: 14 },
    { title: 'Reservar la sorpresa del aniversario', d: 20, who: 'yo', cat: 'Plan', secret: true, desc: 'Mirar el restaurante de la terraza en Malasaña.' },
    { title: 'Cumple de Marta', d: 22, who: 'pareja', cat: 'Cumpleaños', rec: 'anual', year: 1993, aviso: 3 },
    { title: 'Cena con Ana y Luis', d: 3, t: '21:00', t2: '23:30', who: 'los2', cat: 'Plan', loc: 'La Tasquita, Lavapiés', aviso: 1 },
    { title: 'Escapada a Asturias', d: 17, end: 19, who: 'los2', cat: 'Viaje', loc: 'Cangas de Onís', desc: 'Casa rural reservada. Llevar botas.' },
    { title: 'Dermatólogo', d: 6, t: '09:15', t2: '10:00', who: 'yo', cat: 'Médico', loc: 'Centro de salud', aviso: 1 },
    { title: 'Dentista', d: -5, t: '17:00', t2: '17:45', who: 'pareja', cat: 'Médico' },
    { title: 'Pilates', d: -27, t: '19:00', t2: '20:00', who: 'pareja', cat: 'Deporte', rec: 'semanal', loc: 'Estudio del barrio' },
    { title: 'Pádel con Javi', d: 1, t: '20:00', t2: '21:30', who: 'yo', cat: 'Deporte' },
    { title: 'Comida en casa de tus padres', d: -12, t: '14:00', t2: '17:30', who: 'los2', cat: 'Familia', story: 'Cocido de la abuela y sobremesa larguísima. Nos llevamos táper para dos días.' },
    { title: 'Concierto de Vetusta Morla', d: -20, t: '21:00', t2: '23:30', who: 'los2', cat: 'Plan', loc: 'WiZink Center', story: 'Cantamos «Copenhague» a gritos. De lo mejor del año.' },
    { title: 'Viaje de trabajo a Barcelona', d: 40, end: 41, who: 'yo', cat: 'Trabajo' },
    { title: 'Cena de empresa', d: 10, t: '21:00', t2: '23:59', who: 'pareja', cat: 'Trabajo', loc: 'Hotel Wellington' },
    { title: 'ITV del coche', d: 25, t: '10:30', t2: '11:15', who: 'los2', cat: 'Otro', loc: 'ITV Coslada', aviso: 7 },
    { title: 'Revisión de la caldera', d: 14, t: '09:00', t2: '10:00', who: 'los2', cat: 'Casa' },
    { title: 'Peluquería', d: 4, t: '12:00', t2: '13:00', who: 'pareja', cat: 'Otro' },
    { title: 'Revisión anual', d: -25, t: '08:30', t2: '09:00', who: 'yo', cat: 'Médico' },
    { title: 'Cine: estreno de la nueva de Almodóvar', d: 7, t: '22:00', t2: '00:15', who: 'los2', cat: 'Plan', loc: 'Cines Golem' },
    { title: 'Mercadillo de Navidad', d: 2, t: '18:00', t2: '20:00', who: 'los2', cat: 'Plan', loc: 'Plaza Mayor' },
    { title: 'Reunión trimestral', d: 30, t: '10:00', t2: '12:00', who: 'pareja', cat: 'Trabajo' },
    { title: 'Cena con los de la uni', d: 44, t: '21:30', t2: '23:59', who: 'los2', cat: 'Plan' },
    { title: 'Ayudar a mi hermano con la mudanza', d: -8, who: 'yo', cat: 'Familia', story: 'Tres viajes en furgoneta y pizza al final. Agotados.' },
    { title: 'Entreno de piernas', d: -3, t: '19:30', t2: '20:30', who: 'yo', cat: 'Deporte' },
    { title: 'Repasar facturas del mes', d: -38, who: 'los2', cat: 'Casa', rec: 'mensual' },
    { title: 'Regalo de Reyes para Miguel', d: 15, who: 'pareja', cat: 'Plan', secret: true },
  ]

  const events = ev.map((e) => {
    let start = day(e.d)
    if (e.year) start = withYear(start, e.year)
    const allDay = !e.t
    const endDay = e.end != null ? day(e.end) : start
    const owner = e.secret ? (e.who === 'pareja' ? partner : me) : e.who === 'yo' ? me : e.who === 'pareja' ? partner : null
    return {
      id: id(), household_id: h, created_by: e.who === 'pareja' ? partner : me,
      scope: e.who === 'los2' && !e.secret ? 'compartido' : 'personal', owner_id: owner, is_secret: !!e.secret,
      title: e.title, description: e.desc ?? null, category_id: cat(e.cat),
      start_at: iso(start, e.t), end_at: allDay ? (endDay !== start ? iso(endDay) : null) : iso(e.t2 && e.t2 < e.t! ? day(e.d + 1) : endDay, e.t2 ?? e.t),
      all_day: allDay, location: e.loc ?? null, recurrence: e.rec ?? null, remind_days_before: e.aviso ?? null,
      story: e.story ?? null, created_at: created, updated_at: created,
    }
  })

  // Laborables (sin fines de semana ni festivos nacionales)
  const national = new Set((store.holidays ?? []).filter((x) => x.scope === 'nacional').map((x) => String(x.date)))
  const isWork = (d: string) => { const g = new Date(`${d}T12:00:00`).getDay(); return g !== 0 && g !== 6 && !national.has(d) }
  const workdays = (from: number, n: number) => {
    const out: string[] = []
    for (let k = from; out.length < n && k < from + 60; k++) if (isWork(day(k))) out.push(day(k))
    return out
  }
  const vacRows = (user: string, dates: string[], status: 'aprobada' | 'solicitada' = 'aprobada', half: string[] = []) =>
    dates.map((date) => ({ id: id(), household_id: h, user_id: user, date, half_day: half.includes(date), status, note: null }))

  const myPast = workdays(-16, 3)
  const myTrip = workdays(16, 5)
  const paTrip = workdays(18, 5)
  const paLater = workdays(50, 3)
  const vacation_days = [
    ...vacRows(me, myPast, 'aprobada', [myPast[2]]),
    ...vacRows(me, myTrip),
    ...vacRows(partner, paTrip),
    ...vacRows(partner, paLater, 'solicitada'),
  ]
  const vacSet = new Set(vacation_days.map((v) => `${v.user_id}:${v.date}`))

  const y = new Date().getFullYear()
  const vacation_allowances = [me, partner].flatMap((u) => [y, y + 1].map((year) => ({
    id: id(), household_id: h, user_id: u, year, days_total: 23, carry_over: 0, count_mode: 'laborables',
  })))

  // Oficina: Miguel martes y jueves; la pareja lunes y miércoles. Últimas y próximas 4 semanas.
  const office_days: Record<string, unknown>[] = []
  for (let k = -28; k <= 28; k++) {
    const d = day(k)
    if (!isWork(d)) continue
    const g = new Date(`${d}T12:00:00`).getDay()
    if ((g === 2 || g === 4) && !vacSet.has(`${me}:${d}`)) office_days.push({ id: id(), household_id: h, user_id: me, date: d, kind: k === 9 ? 'viaje' : 'oficina', note: null })
    if ((g === 1 || g === 3) && !vacSet.has(`${partner}:${d}`)) office_days.push({ id: id(), household_id: h, user_id: partner, date: d, kind: 'oficina', note: null })
    if (g === 3 && Math.floor((k + 28) / 7) % 2 === 0 && !vacSet.has(`${me}:${d}`)) office_days.push({ id: id(), household_id: h, user_id: me, date: d, kind: 'oficina', note: null })
  }

  return { events, vacation_days, vacation_allowances, office_days }
}
