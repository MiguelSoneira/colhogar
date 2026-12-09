import type { DemoCtx } from '../../demo/seed'

type R = Record<string, unknown>

// Datos de ejemplo del módulo para el modo demo: { tabla: filas[] }
export function demoCasa(ctx: DemoCtx): Record<string, R[]> {
  const { h, me, partner, day, id } = ctx
  const at = (n: number, hh = 10) => `${day(n)}T${String(hh).padStart(2, '0')}:00:00.000Z`

  /* Catálogo de productos */
  const catalogo: [string, string, string, number][] = [
    ['Patatas', 'Fruta y verdura', 'kg', 1.29], ['Tomates', 'Fruta y verdura', 'kg', 2.19], ['Cebollas', 'Fruta y verdura', 'kg', 1.49],
    ['Plátanos de Canarias', 'Fruta y verdura', 'kg', 2.39], ['Manzanas', 'Fruta y verdura', 'kg', 2.09], ['Naranjas', 'Fruta y verdura', 'kg', 1.69],
    ['Lechuga', 'Fruta y verdura', 'ud', 0.89], ['Aguacates', 'Fruta y verdura', 'malla', 2.99], ['Pimientos rojos', 'Fruta y verdura', 'kg', 2.79],
    ['Calabacín', 'Fruta y verdura', 'ud', 0.75], ['Ajos', 'Fruta y verdura', 'malla', 1.35],
    ['Pechuga de pollo', 'Carne y pescado', 'kg', 7.49], ['Carne picada mixta', 'Carne y pescado', 'kg', 6.95], ['Lomo de cerdo', 'Carne y pescado', 'kg', 6.29],
    ['Salmón', 'Carne y pescado', 'kg', 15.9], ['Merluza', 'Carne y pescado', 'kg', 11.5], ['Jamón serrano', 'Carne y pescado', 'paquete', 2.85],
    ['Leche semidesnatada', 'Lácteos y huevos', 'brick', 0.95], ['Huevos L', 'Lácteos y huevos', 'docena', 2.65], ['Yogur natural', 'Lácteos y huevos', 'pack', 1.45],
    ['Queso curado', 'Lácteos y huevos', 'ud', 4.6], ['Mantequilla', 'Lácteos y huevos', 'ud', 2.35], ['Queso fresco batido', 'Lácteos y huevos', 'ud', 1.2],
    ['Pan de barra', 'Panadería', 'ud', 0.6], ['Pan de molde integral', 'Panadería', 'paquete', 1.55],
    ['Aceite de oliva virgen extra', 'Despensa', 'botella', 8.95], ['Arroz redondo', 'Despensa', 'paquete', 1.35], ['Macarrones', 'Despensa', 'paquete', 0.95],
    ['Garbanzos cocidos', 'Despensa', 'bote', 0.85], ['Tomate frito', 'Despensa', 'brick', 0.89], ['Atún en aceite', 'Despensa', 'pack', 3.6],
    ['Café molido', 'Despensa', 'paquete', 3.4], ['Copos de avena', 'Despensa', 'paquete', 1.25],
    ['Guisantes congelados', 'Congelados', 'bolsa', 1.39], ['Pizza congelada', 'Congelados', 'ud', 2.75],
    ['Agua mineral 1,5 l', 'Bebidas', 'pack', 1.98], ['Cerveza', 'Bebidas', 'pack', 3.9],
    ['Detergente líquido', 'Limpieza', 'botella', 5.75], ['Papel de cocina', 'Limpieza', 'paquete', 2.1], ['Bolsas de basura', 'Limpieza', 'paquete', 1.5],
    ['Papel higiénico', 'Higiene', 'paquete', 3.95], ['Gel de ducha', 'Higiene', 'botella', 1.85], ['Pasta de dientes', 'Higiene', 'ud', 1.6],
  ]
  const products = catalogo.map(([name, category, default_unit, last_price]) => ({ id: id(), household_id: h, name, category, default_unit, last_price }))

  /* Listas */
  const semanal = (ctx.store.shopping_lists?.[0]?.id as string | undefined) ?? id()
  const extraLists: R[] = ctx.store.shopping_lists?.[0] ? [] : [{ id: semanal, household_id: h, name: 'Compra semanal', store: null, archived: false, created_at: at(-30) }]
  if (ctx.store.shopping_lists?.[0]) ctx.store.shopping_lists[0].created_at = at(-30)
  const grande = id()
  extraLists.push({ id: grande, household_id: h, name: 'Mercadona grande', store: 'Mercadona', archived: false, created_at: at(-12) })

  const item = (list_id: string, name: string, quantity: number, o: { by?: string; checked?: string; menu?: boolean; note?: string; ago?: number; unit?: string; category?: string; price?: number | null } = {}): R => {
    const p = products.find((x) => x.name === name)
    return {
      id: id(), household_id: h, list_id, product_id: p?.id ?? null, name, quantity,
      unit: o.unit ?? p?.default_unit ?? 'ud', category: o.category ?? p?.category ?? 'Otros', price: o.price !== undefined ? o.price : p?.last_price ?? null,
      note: o.note ?? null, checked: !!o.checked, checked_by: o.checked ?? null, added_by: o.by ?? me,
      source: o.menu ? 'menu' : 'manual', created_at: at(-(o.ago ?? 1)),
    }
  }
  const shopping_items: R[] = [
    item(semanal, 'Leche semidesnatada', 6, { by: partner, ago: 3 }),
    item(semanal, 'Huevos L', 1, { ago: 3, checked: me }),
    item(semanal, 'Patatas', 2, { by: partner, ago: 2 }),
    item(semanal, 'Tomates', 1, { ago: 2, checked: partner }),
    item(semanal, 'Pechuga de pollo', 1, { menu: true, ago: 2, note: 'Para el curry del jueves' }),
    item(semanal, 'Calabacín', 2, { menu: true, ago: 2 }),
    item(semanal, 'Plátanos de Canarias', 1.5, { by: partner, ago: 2, checked: partner }),
    item(semanal, 'Pan de molde integral', 1, { ago: 1 }),
    item(semanal, 'Yogur natural', 2, { by: partner, ago: 1, checked: me }),
    item(semanal, 'Café molido', 1, { ago: 1, note: 'El de tueste natural' }),
    item(semanal, 'Tomate frito', 3, { by: partner, ago: 1 }),
    item(semanal, 'Papel higiénico', 1, { ago: 1 }),
    item(semanal, 'Detergente líquido', 1, { by: partner, ago: 0 }),
    item(semanal, 'Comida húmeda gato', 12, { unit: 'lata', category: 'Mascotas', price: null, ago: 0, by: partner }),
    item(grande, 'Aceite de oliva virgen extra', 2, { ago: 6 }),
    item(grande, 'Agua mineral 1,5 l', 2, { by: partner, ago: 6 }),
    item(grande, 'Atún en aceite', 2, { ago: 5 }),
    item(grande, 'Arroz redondo', 2, { by: partner, ago: 5 }),
    item(grande, 'Papel de cocina', 1, { ago: 4 }),
    item(grande, 'Bolsas de basura', 2, { by: partner, ago: 4 }),
    item(grande, 'Cerveza', 1, { ago: 3, note: 'Para el sábado' }),
  ]

  /* Despensa */
  const pan = (name: string, quantity: number, unit: string, location: string, exp: number | null): R =>
    ({ id: id(), household_id: h, name, quantity, unit, location, expires_on: exp == null ? null : day(exp), updated_at: at(-2) })
  const pantry_items: R[] = [
    pan('Arroz redondo', 1, 'paquete', 'Despensa', 300), pan('Macarrones', 2, 'paquete', 'Despensa', 420), pan('Garbanzos cocidos', 3, 'bote', 'Despensa', 500),
    pan('Aceite de oliva virgen extra', 1, 'botella', 'Despensa', 260), pan('Atún en aceite', 0, 'pack', 'Despensa', null), pan('Copos de avena', 1, 'paquete', 'Despensa', 2),
    pan('Café molido', 0, 'paquete', 'Despensa', null), pan('Pan de molde integral', 1, 'paquete', 'Despensa', 1), pan('Patatas', 1.5, 'kg', 'Despensa', null),
    pan('Leche semidesnatada', 2, 'brick', 'Nevera', 6), pan('Yogur natural', 1, 'pack', 'Nevera', -1), pan('Queso curado', 1, 'ud', 'Nevera', 35),
    pan('Jamón serrano', 1, 'paquete', 'Nevera', 3), pan('Queso fresco batido', 1, 'ud', 'Nevera', 0), pan('Huevos L', 0.5, 'docena', 'Nevera', 12),
    pan('Mantequilla', 1, 'ud', 'Nevera', 40), pan('Lechuga', 1, 'ud', 'Nevera', 2),
    pan('Guisantes congelados', 1, 'bolsa', 'Congelador', 180), pan('Pizza congelada', 2, 'ud', 'Congelador', 90), pan('Merluza', 600, 'g', 'Congelador', 60),
    pan('Carne picada mixta', 500, 'g', 'Congelador', -4),
  ]

  /* Tareas puntuales */
  const task = (title: string, o: { to?: string | null; due?: number | null; prio?: 1 | 2 | 3; cat?: string; done?: number; by?: string; notes?: string; ago?: number }): R => ({
    id: id(), household_id: h, title, notes: o.notes ?? null, assigned_to: o.to ?? null, due_date: o.due == null ? null : day(o.due),
    priority: o.prio ?? 2, category: o.cat ?? null, done: o.done != null, done_at: o.done != null ? at(o.done, 19) : null,
    created_by: o.by ?? me, created_at: at(-(o.ago ?? 5)),
  })
  const tasks: R[] = [
    task('Llamar al fontanero por la cisterna', { to: me, due: -1, prio: 1, cat: 'Arreglos', ago: 4, notes: 'Pierde agua desde el lunes' }),
    task('Renovar el seguro del hogar', { to: partner, due: 9, prio: 1, cat: 'Papeles', by: partner, ago: 10 }),
    task('Cambiar la bombilla del pasillo', { to: me, prio: 3, cat: 'Arreglos', ago: 2 }),
    task('Llevar ropa de invierno al trastero', { due: 5, prio: 2, cat: 'Orden', by: partner, ago: 6 }),
    task('Comprar regalo para el cumple de Lucía', { to: partner, due: 12, prio: 2, cat: 'Regalos', by: partner, ago: 3 }),
    task('Revisar la caldera antes del frío', { to: me, due: 3, prio: 2, cat: 'Arreglos', ago: 8 }),
    task('Devolver el paquete de Amazon', { to: partner, prio: 2, cat: 'Recados', done: -2, by: partner, ago: 7 }),
    task('Pedir cita para la ITV', { to: me, prio: 2, cat: 'Papeles', done: -5, ago: 12 }),
    task('Montar la estantería del despacho', { prio: 3, cat: 'Arreglos', done: -9, ago: 20 }),
  ]

  /* Historial de limpieza: 3 semanas de ambos, y la ficha de cada tarea al día con él */
  const plan: Record<string, { lastAgo: number; assigned?: string; turno?: boolean }> = {
    'Aspirar y fregar suelos': { lastAgo: 8 },
    'Baños a fondo': { lastAgo: 7, assigned: partner, turno: true },
    'Cocina a fondo': { lastAgo: 4 },
    'Cambiar sábanas': { lastAgo: 12, assigned: me },
    'Polvo': { lastAgo: 5 },
    'Limpiar nevera': { lastAgo: 20, assigned: partner },
    'Sacar basura y reciclaje': { lastAgo: 2, assigned: me, turno: true },
  }
  const chore_log: R[] = []
  const chores = (ctx.store.chores ?? []) as R[]
  chores.forEach((c, ci) => {
    const freq = Number(c.frequency_days) || 7
    const p = plan[String(c.title)] ?? { lastAgo: 3 }
    let k = 0
    for (let ago = p.lastAgo; ago <= 21; ago += freq) {
      // Se alternan, con algún día de retraso para que no parezca de reloj
      const who = (k + ci) % 3 === 2 ? me : (k + ci) % 2 === 0 ? me : partner
      chore_log.push({ id: id(), household_id: h, chore_id: c.id, done_by: who, done_on: day(-ago) })
      k++
    }
    const last = day(-p.lastAgo)
    c.last_done = last
    c.next_due = day(-p.lastAgo + freq)
    if (p.assigned) c.assigned_to = p.assigned
    if (p.turno) c.notes = '#turno'
  })

  return { products, shopping_lists: extraLists, shopping_items, pantry_items, tasks, chore_log }
}
