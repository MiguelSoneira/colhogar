import type { DemoCtx } from '../../demo/seed'

const IMG = 'https://image.tmdb.org/t/p/w342'
type R = Record<string, unknown>

// Datos de ejemplo del módulo para el modo demo: { tabla: filas[] }
export function demoOcio(ctx: DemoCtx): Record<string, R[]> {
  const { h, me, partner, day, id } = ctx
  const at = (n: number, hh = '21:30') => new Date(`${day(n)}T${hh}:00`).toISOString()
  const mediodia = (n: number) => new Date(`${day(n)}T12:00:00`).toISOString()

  /* ───────── Pelis y series ───────── */
  const media: R[] = []
  const ratings: R[] = []
  const peli = (o: {
    tmdb?: number; tipo?: 'movie' | 'tv'; title: string; original?: string; year: number; poster?: string; overview: string; genres: string[]
    runtime?: number; seasons?: number; providers: string[]; status: string; by: string; resp?: 'si' | 'luego' | 'no'; respDays?: number
    plan?: number; vista?: number; note?: string; created: number; notas?: [number | null, number | null, string?, string?]
  }) => {
    const mid = id()
    media.push({
      id: mid, household_id: h, tmdb_id: o.tmdb ?? null, media_type: o.tipo ?? 'movie', title: o.title, original_title: o.original ?? null,
      year: o.year, poster_url: o.poster ? IMG + o.poster : null, overview: o.overview, genres: o.genres,
      runtime: o.tipo === 'tv' ? null : o.runtime ?? null, seasons: o.tipo === 'tv' ? o.seasons ?? null : null, providers: o.providers,
      filmaffinity_url: null, status: o.status, added_by: o.by, partner_response: o.resp ?? null,
      responded_at: o.resp ? at(o.respDays ?? o.created + 1, '22:10') : null, planned_for: o.plan != null ? day(o.plan) : null,
      watched_on: o.vista != null ? day(o.vista) : null, note: o.note ?? null, created_at: at(o.created, '20:15'),
    })
    if (o.notas) {
      const [a, b, ca, cb] = o.notas
      if (a != null || ca) ratings.push({ id: id(), household_id: h, media_id: mid, user_id: me, rating: a, comment: ca ?? null })
      if (b != null || cb) ratings.push({ id: id(), household_id: h, media_id: mid, user_id: partner, rating: b, comment: cb ?? null })
    }
    return mid
  }

  // Vistas
  peli({ tmdb: 496243, title: 'Parásitos', original: '기생충', year: 2019, poster: '/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg', genres: ['Comedia', 'Thriller', 'Drama'], runtime: 133, providers: ['Filmin', 'Prime Video'],
    overview: 'Una familia sin trabajo se va colando, uno a uno, en la casa de unos ricos. Lo que empieza como comedia acaba muy lejos de ahí.',
    status: 'vista', by: partner, resp: 'si', created: -170, vista: -150, notas: [9, 9, 'El giro de la mitad no lo vi venir.', 'De las mejores que hemos visto juntos.'] })
  peli({ tmdb: 157336, title: 'Interstellar', year: 2014, poster: '/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg', genres: ['Ciencia ficción', 'Aventura', 'Drama'], runtime: 169, providers: ['Prime Video'],
    overview: 'Con la Tierra agotada, un grupo de astronautas cruza un agujero de gusano buscando un hogar nuevo para la humanidad.',
    status: 'vista', by: me, created: -130, vista: -120, notas: [10, 8, 'La banda sonora, increíble.', 'Larga, pero merece la pena.'] })
  peli({ tmdb: 71446, tipo: 'tv', title: 'La casa de papel', year: 2017, poster: '/reEMJA1uzscCbkpeRJeTT2bjqUp.jpg', genres: ['Crimen', 'Drama'], seasons: 5, providers: ['Netflix'],
    overview: 'El Profesor reúne a ocho atracadores para el golpe perfecto: encerrarse en la Fábrica Nacional de Moneda y Timbre.',
    status: 'vista', by: partner, resp: 'si', created: -260, vista: -200, notas: [7, 8, 'Las primeras temporadas, lo mejor.', undefined] })
  peli({ tmdb: 87108, tipo: 'tv', title: 'Chernóbil', original: 'Chernobyl', year: 2019, poster: '/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg', genres: ['Drama', 'Historia'], seasons: 1, providers: ['Max'],
    overview: 'Cómo se vivió por dentro el accidente nuclear de 1986 y quién pagó el precio de ocultarlo.',
    status: 'vista', by: me, created: -75, vista: -60, notas: [10, 9, 'Angustiosa y perfecta.', 'Cinco capítulos sin respirar.'] })
  peli({ title: 'As bestas', year: 2022, genres: ['Thriller', 'Drama'], runtime: 137, providers: ['Movistar Plus+'],
    overview: 'Una pareja francesa se instala en una aldea gallega y choca con sus vecinos por un parque eólico.',
    status: 'vista', by: partner, resp: 'si', created: -45, vista: -35, note: 'Ganó el Goya a mejor película', notas: [8, 9, undefined, 'La escena de la cocina…'] })
  peli({ tmdb: 129, title: 'El viaje de Chihiro', original: '千と千尋の神隠し', year: 2001, poster: '/39wmItIWsg5sZMyRUHLkWBcuVCM.jpg', genres: ['Animación', 'Fantasía', 'Familia'], runtime: 125, providers: ['Netflix'],
    overview: 'Una niña queda atrapada en un mundo de espíritus y tiene que trabajar en una casa de baños para salvar a sus padres.',
    status: 'vista', by: partner, resp: 'si', created: -25, vista: -18, notas: [9, 10, 'Preciosa.', 'Mi favorita de Ghibli, siempre.'] })
  peli({ title: 'La sociedad de la nieve', year: 2023, genres: ['Drama', 'Historia'], runtime: 144, providers: ['Netflix'],
    overview: 'El accidente de los Andes de 1972 contado desde dentro, con los nombres y las voces de los que estuvieron allí.',
    status: 'vista', by: me, created: -95, vista: -80, notas: [9, 8, 'Bayona en estado de gracia.', 'Dura, pero muy bonita.'] })
  peli({ tmdb: 13, title: 'Forrest Gump', year: 1994, poster: '/arw2vcBveWOVZr6pxd9XTd1TdQa.jpg', genres: ['Comedia', 'Drama', 'Romance'], runtime: 142, providers: ['SkyShowtime'],
    overview: 'Un hombre sencillo atraviesa sin proponérselo cuarenta años de historia de Estados Unidos.',
    status: 'vista', by: me, created: -14, vista: -9, notas: [8, null, 'Hacía años que no la veía.'] })

  // Viendo
  peli({ tmdb: 70523, tipo: 'tv', title: 'Dark', year: 2017, poster: '/apbrbWs8M9lyOpJYU5WXrpFbk1Z.jpg', genres: ['Misterio', 'Ciencia ficción', 'Drama'], seasons: 3, providers: ['Netflix'],
    overview: 'La desaparición de dos niños en un pueblo alemán destapa un secreto que une a cuatro familias a lo largo de varias generaciones.',
    status: 'viendo', by: partner, resp: 'si', created: -30, note: 'Hay que verla con libreta' })
  peli({ tmdb: 66732, tipo: 'tv', title: 'Stranger Things', year: 2016, poster: '/49WJfeN0moxb9IPfGn8AIqMGskD.jpg', genres: ['Ciencia ficción', 'Misterio', 'Drama'], seasons: 4, providers: ['Netflix'],
    overview: 'En un pueblo de Indiana en los ochenta, un niño desaparece y sus amigos se topan con una chica con poderes y un mundo al revés.',
    status: 'viendo', by: me, created: -20, note: 'Repasarla antes de la última temporada' })

  // Por ver
  peli({ tmdb: 872585, title: 'Oppenheimer', year: 2023, poster: '/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg', genres: ['Drama', 'Historia'], runtime: 181, providers: ['Prime Video'],
    overview: 'La historia del físico que dirigió el proyecto Manhattan y de lo que vino después de la primera bomba atómica.',
    status: 'pendiente', by: me, created: -40, plan: 3 })
  peli({ tmdb: 693134, title: 'Dune: Parte dos', original: 'Dune: Part Two', year: 2024, poster: '/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg', genres: ['Ciencia ficción', 'Aventura'], runtime: 167, providers: ['Max'],
    overview: 'Paul Atreides se une a los Fremen para vengar a su familia mientras intenta evitar un futuro que solo él puede ver.',
    status: 'pendiente', by: partner, resp: 'si', created: -22, plan: 10 })
  peli({ tipo: 'tv', title: 'Patria', year: 2020, genres: ['Drama'], seasons: 1, providers: ['Max'],
    overview: 'Dos familias de un pueblo guipuzcoano, amigas de toda la vida, separadas por el terrorismo de ETA.',
    status: 'pendiente', by: me, created: -55, note: 'Me la recomendó Laura' })
  peli({ tmdb: 680, title: 'Pulp Fiction', year: 1994, poster: '/d5iIlFn5s0ImszYzBPb8JPIfbXD.jpg', genres: ['Thriller', 'Crimen'], runtime: 154, providers: ['Prime Video'],
    overview: 'Dos sicarios, un boxeador, la mujer de un gánster y una pareja de atracadores, en historias que se cruzan en Los Ángeles.',
    status: 'pendiente', by: me, resp: 'si', created: -16, respDays: -15 })

  // Propuestas
  const padrino = peli({ tmdb: 238, title: 'El padrino', original: 'The Godfather', year: 1972, poster: '/3bhkrj58Vtu7enYsRolD1fZdja1.jpg', genres: ['Drama', 'Crimen'], runtime: 175, providers: ['SkyShowtime'],
    overview: 'Don Vito Corleone dirige la familia mafiosa más poderosa de Nueva York, y su hijo menor no quiere saber nada del negocio.',
    status: 'propuesta', by: partner, created: -1, note: 'Es un clásico y nunca la hemos visto juntos' })
  const bb = peli({ tmdb: 1396, tipo: 'tv', title: 'Breaking Bad', year: 2008, poster: '/ggFHVNu6YYI5L9pCfOacjizRGt.jpg', genres: ['Drama', 'Crimen'], seasons: 5, providers: ['Netflix'],
    overview: 'Un profesor de química con un cáncer terminal empieza a fabricar metanfetamina para asegurar el futuro de su familia.',
    status: 'propuesta', by: partner, created: -2, note: 'Me la recomendó Laura: dice que engancha desde el primer capítulo' })
  peli({ tmdb: 550, title: 'El club de la lucha', original: 'Fight Club', year: 1999, poster: '/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg', genres: ['Drama', 'Thriller'], runtime: 139, providers: ['Disney+'],
    overview: 'Un oficinista con insomnio conoce a un vendedor de jabón y juntos montan un club de peleas clandestino.',
    status: 'propuesta', by: me, created: -4, note: 'Para un viernes con ganas de pensar' })
  peli({ tmdb: 1399, tipo: 'tv', title: 'Juego de tronos', original: 'Game of Thrones', year: 2011, poster: '/1XS1oqL89opfnbLl8WnZY1O1uJx.jpg', genres: ['Fantasía', 'Drama', 'Aventura'], seasons: 8, providers: ['Max'],
    overview: 'Varias familias nobles se disputan el Trono de Hierro mientras, más allá del Muro, despierta algo mucho peor.',
    status: 'propuesta', by: partner, resp: 'luego', created: -12, respDays: -11, note: 'Para el verano, que es larga' })

  // Descartada
  peli({ tipo: 'tv', title: 'Élite', year: 2018, genres: ['Drama', 'Misterio'], seasons: 8, providers: ['Netflix'],
    overview: 'Tres becados llegan a Las Encinas, el colegio más exclusivo de España, y un asesinato lo cambia todo.',
    status: 'descartada', by: partner, resp: 'no', created: -70, respDays: -69 })

  /* ───────── Planes y recuerdos ───────── */
  const planCat = (ctx.store.event_categories ?? []).find((c) => c.name === 'Plan')?.id ?? null
  const events: R[] = []
  const evento = (title: string, n: number, location: string, by: string) => {
    const eid = id()
    events.push({
      id: eid, household_id: h, created_by: by, scope: 'compartido', owner_id: null, is_secret: false, title, description: null, category_id: planCat,
      start_at: mediodia(n), end_at: null, all_day: true, location, recurrence: null, remind_days_before: null, story: null,
      created_at: at(Math.min(n, 0) - 7, '19:00'), updated_at: at(Math.min(n, 0) - 7, '19:00'),
    })
    return eid
  }
  const mem = (o: { kind: 'propuesta' | 'recuerdo'; title: string; desc: string; date?: number; location: string; category: string; status: string; rating?: number; cost?: number; url?: string; event?: string; by: string; created: number }) => {
    const mid = id()
    memories.push({
      id: mid, household_id: h, kind: o.kind, title: o.title, description: o.desc, date: o.date != null ? day(o.date) : null, location: o.location,
      category: o.category, status: o.status, rating: o.rating ?? null, cost: o.cost ?? null, url: o.url ?? null, event_id: o.event ?? null,
      created_by: o.by, created_at: at(o.created, '18:40'),
    })
    return mid
  }
  const memories: R[] = []

  // Planes
  const albarracin = mem({ kind: 'propuesta', title: 'Escapada a Albarracín', category: 'Escapada', date: 24, location: 'Albarracín, Teruel', cost: 280, by: partner, created: -1, status: 'pendiente',
    url: 'https://www.turismodearagon.com', desc: 'Dos noches en una casa rural del casco antiguo. Salimos el viernes después de comer y volvemos el domingo. Con chimenea, si puede ser.' })
  mem({ kind: 'propuesta', title: 'Concierto de Vetusta Morla', category: 'Concierto', date: 52, location: 'Movistar Arena, Madrid', cost: 96, by: me, created: -3, status: 'pendiente',
    desc: 'Salen las entradas el lunes a las 10:00. Pista, que en grada no se disfruta igual.' })
  mem({ kind: 'propuesta', title: 'Luces de Navidad y chocolate con churros', category: 'Cultura', date: 6, location: 'Centro de Madrid', cost: 25, by: partner, created: -9, status: 'aceptada',
    event: evento('🎭 Luces de Navidad y chocolate con churros', 6, 'Centro de Madrid', partner), desc: 'Paseo desde Cibeles hasta Sol y merendar en San Ginés.' })
  mem({ kind: 'propuesta', title: 'Ruta por el Hayedo de Tejera Negra', category: 'Naturaleza', location: 'Cantalojas, Guadalajara', cost: 20, by: me, created: -20, status: 'aceptada',
    desc: 'Senda de Carretas, unas 4 horas. Mejor en otoño, con el bosque rojo. Llevar bocadillos.' })
  mem({ kind: 'propuesta', title: 'Clase de cerámica para dos', category: 'Otro', location: 'Lavapiés, Madrid', cost: 70, by: me, created: -40, status: 'descartada',
    desc: 'Taller de torno de dos horas. Te llevas lo que hagas.' })

  // Recuerdos
  mem({ kind: 'recuerdo', title: 'Fin de semana en Lisboa', category: 'Viaje', date: -340, location: 'Lisboa', cost: 620, rating: 5, by: me, created: -338, status: 'hecha',
    desc: 'Tres días andando sin parar. El tranvía 28 lleno hasta arriba, pasteles de Belém recién hechos y la puesta de sol desde el mirador de Santa Lucía.\n\nLa cena en Alfama con fado en directo fue lo mejor del viaje. Hay que volver.' })
  mem({ kind: 'recuerdo', title: 'Senderismo por La Pedriza', category: 'Naturaleza', date: -290, location: 'Manzanares el Real, Madrid', cost: 0, rating: 4, by: partner, created: -289, status: 'hecha',
    desc: 'Subimos hasta el Yelmo. Nos perdimos un poco en la bajada, pero las vistas lo compensaron. Llegamos reventados.' })
  mem({ kind: 'recuerdo', title: 'Concierto de Rozalén', category: 'Concierto', date: -245, location: 'Noches del Botánico, Madrid', cost: 76, rating: 5, by: partner, created: -244, status: 'hecha',
    desc: 'Al aire libre, con una noche de verano perfecta. Cantó «La puerta violeta» y medio público acabó llorando.' })
  mem({ kind: 'recuerdo', title: 'Cena de aniversario', category: 'Restaurante', date: -200, location: 'Sobrino de Botín, Madrid', cost: 138, rating: 5, by: me, created: -199, status: 'hecha',
    event: evento('🍽️ Cena de aniversario', -200, 'Sobrino de Botín, Madrid', me), desc: 'Cochinillo, una botella de Ribera y la mesa de abajo, en la bodega. Paseo por la Plaza Mayor después.' })
  mem({ kind: 'recuerdo', title: 'Escapada a Sigüenza', category: 'Escapada', date: -150, location: 'Sigüenza, Guadalajara', cost: 210, rating: 4, by: partner, created: -149, status: 'hecha',
    desc: 'Dormimos en el parador del castillo. Paseo por la Alameda y migas en la plaza. Tranquilo y bonito.' })
  mem({ kind: 'recuerdo', title: 'Exposición de Sorolla', category: 'Cultura', date: -95, location: 'Museo Sorolla, Madrid', cost: 6, rating: 4, by: me, created: -95, status: 'hecha',
    desc: 'La casa-museo es preciosa. Nos quedamos un buen rato en el jardín. Salimos con ganas de playa.' })
  mem({ kind: 'recuerdo', title: 'Partido en el Metropolitano', category: 'Deporte', date: -50, location: 'Estadio Metropolitano, Madrid', cost: 120, rating: 3, by: me, created: -50, status: 'hecha',
    desc: 'Empate sin goles y un frío que pelaba. El ambiente, eso sí, espectacular.' })
  mem({ kind: 'recuerdo', title: 'Noche de pizza casera y peli', category: 'En casa', date: -12, location: 'Casa', cost: 15, rating: 4, by: partner, created: -12, status: 'hecha',
    desc: 'Masa hecha a mano, que salió mejor de lo esperado. Después, «Forrest Gump» en el sofá.' })

  /* ───────── Avisos de las propuestas de la pareja ───────── */
  const aviso = (title: string, link: string, entity_type: string, entity_id: string, type: string, created: number) => ({
    id: id(), household_id: h, to_user: me, from_user: partner, type, title, body: null, link, entity_type, entity_id, read_at: null, created_at: at(created, '20:16'),
  })
  const notifications = [
    aviso('Pareja ha añadido la película «El padrino»', `/ocio/pelis?id=${padrino}`, 'media_items', padrino, 'pelicula', -1),
    aviso('Pareja ha añadido la serie «Breaking Bad»', `/ocio/pelis?id=${bb}`, 'media_items', bb, 'pelicula', -2),
    aviso('Pareja propone: Escapada a Albarracín', `/ocio/planes?id=${albarracin}`, 'memories', albarracin, 'plan', -1),
  ]

  return { media_items: media, media_ratings: ratings, memories, events, notifications }
}
