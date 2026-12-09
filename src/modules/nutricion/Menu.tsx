// /comidas — menú semanal
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Copy, Plus, Check, ShoppingCart, CalendarDays, AlertTriangle } from 'lucide-react'
import { api, useLoad } from '../../lib/api'
import { addDaysStr, todayStr } from '../../lib/format'
import type { Meal, MealPlan } from '../../lib/types'
import { Button, IconButton, Chip, Avatar, Loading, Empty, Badge, intenta, confirmar } from '../../ui'
import { MEALS, MEAL_LABEL, faltasPorPlan, type Need } from './calculo'
import { PlanSheet } from './PlanSheet'
import { cargarDatos, alternarCocinado, anadirFaltas, textoFaltas } from './acciones'
import { diasDesde, f, lunesDe, rangoSemana } from './util'

const BASE: Meal[] = ['desayuno', 'comida', 'cena']

export default function Menu() {
  const hoy = todayStr()
  const [lunes, setLunes] = useState(() => lunesDe(hoy))
  const [extra, setExtra] = useState<Meal[]>([])
  const [sheet, setSheet] = useState<{ plan?: MealPlan; date?: string; meal?: Meal } | null>(null)
  const dom = addDaysStr(lunes, 6)
  const dias = diasDesde(lunes, 7)

  const { data, loading } = useLoad(async () => {
    const desde = hoy < lunes ? hoy : lunes
    const [d, plans] = await Promise.all([cargarDatos(), api.list('meal_plan', { where: [['date', 'gte', desde], ['date', 'lte', dom]], order: [['date', 'asc']] })])
    return { ...d, plans }
  }, [lunes, hoy], ['meal_plan', 'recipes', 'recipe_ingredients', 'pantry_items'])

  const semana = useMemo(() => (data?.plans ?? []).filter((p) => p.date >= lunes && p.date <= dom), [data, lunes, dom])
  const faltas = useMemo(() => (data ? faltasPorPlan(data.plans, data, hoy) : new Map<string, Need[]>()), [data, hoy])
  const recetas = useMemo(() => new Map((data?.recipes ?? []).map((r) => [r.id, r])), [data])
  const visibles = MEALS.filter((m) => BASE.includes(m) || extra.includes(m) || semana.some((p) => p.meal === m))
  const conFalta = semana.filter((p) => faltas.has(p.id)).length

  async function copiarAnterior() {
    const ant = await api.list('meal_plan', { where: [['date', 'gte', addDaysStr(lunes, -7)], ['date', 'lte', addDaysStr(lunes, -1)]] })
    if (!ant.length) { await confirmar('La semana anterior está vacía', { ok: 'Vale' }); return }
    const detalle = semana.length ? `Se añaden ${ant.length} platos a los ${semana.length} que ya hay.` : `Se copian ${ant.length} platos.`
    if (!(await confirmar('¿Copiar la semana anterior?', { detail: detalle, ok: 'Copiar' }))) return
    await intenta(() => api.insertMany('meal_plan', ant.map((p) => ({ date: addDaysStr(p.date, 7), meal: p.meal, recipe_id: p.recipe_id, title: p.title, for_user: p.for_user, servings: p.servings, cooked: false }))), 'Semana copiada')
  }

  const nombre = (p: MealPlan) => (p.recipe_id ? recetas.get(p.recipe_id)?.name ?? 'Receta borrada' : p.title || 'Sin nombre')
  const tarjeta = (p: MealPlan) => {
    const fs = faltas.get(p.id)
    return (
      <div key={p.id} className={`nut-plan ${p.cooked ? 'hecho' : ''} ${fs ? 'falta' : ''} ${p.recipe_id ? '' : 'libre'}`} onClick={() => setSheet({ plan: p })}>
        {p.recipe_id && (
          <button className="nut-cook" title={p.cooked ? 'Cocinado' : 'Marcar cocinado'} aria-label="Cocinado" onClick={(e) => { e.stopPropagation(); alternarCocinado(p) }}>
            <Check size={14} strokeWidth={3} />
          </button>
        )}
        <span className="t">{nombre(p)}</span>
        <span className="m">
          <Avatar id={p.for_user} size={16} />
          {p.servings} {p.servings === 1 ? 'ración' : 'raciones'}
        </span>
        {fs && (
          <>
            <span className="nut-falta">Falta: {textoFaltas(fs)}</span>
            <button className="nut-falta-btn" onClick={(e) => { e.stopPropagation(); anadirFaltas(fs) }}><ShoppingCart size={12} />Añadir a la compra</button>
          </>
        )}
      </div>
    )
  }
  const huecos = (d: string, m: Meal) => semana.filter((p) => p.date === d && p.meal === m)

  return (
    <div className="stack-lg">
      <div className="nut-toolbar">
        <div className="row">
          <IconButton icon={ChevronLeft} label="Semana anterior" onClick={() => setLunes(addDaysStr(lunes, -7))} />
          <div style={{ minWidth: 150, textAlign: 'center' }}>
            <b>{rangoSemana(lunes)}</b>
            <div className="tiny muted">{lunes === lunesDe(hoy) ? 'Esta semana' : lunes === addDaysStr(lunesDe(hoy), 7) ? 'La semana que viene' : lunes < lunesDe(hoy) ? 'Semana pasada' : 'Más adelante'}</div>
          </div>
          <IconButton icon={ChevronRight} label="Semana siguiente" onClick={() => setLunes(addDaysStr(lunes, 7))} />
          {lunes !== lunesDe(hoy) && <Button size="sm" variant="ghost" onClick={() => setLunes(lunesDe(hoy))}>Hoy</Button>}
        </div>
        <div className="row-wrap">
          {(['almuerzo', 'merienda', 'snack'] as Meal[]).map((m) => {
            const fija = semana.some((p) => p.meal === m)
            return <Chip key={m} on={visibles.includes(m)} onClick={() => !fija && setExtra(extra.includes(m) ? extra.filter((x) => x !== m) : [...extra, m])}>{MEAL_LABEL[m]}</Chip>
          })}
          <Button size="sm" icon={Copy} variant="outline" onClick={copiarAnterior}>Copiar semana anterior</Button>
          <Button size="sm" icon={Plus} variant="primary" onClick={() => setSheet({ date: hoy >= lunes && hoy <= dom ? hoy : lunes, meal: 'comida' })}>Añadir</Button>
        </div>
      </div>

      {conFalta > 0 && (
        <div className="nut-aviso warn" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span className="row strong" style={{ color: 'var(--warning)' }}><AlertTriangle size={17} />{conFalta === 1 ? 'A un plato le faltan ingredientes' : `A ${conFalta} platos les faltan ingredientes`}</span>
          <Link to="/comidas/falta"><Button size="sm" icon={ShoppingCart}>Ver qué falta</Button></Link>
        </div>
      )}

      {loading && !data ? <Loading /> : (
        <>
          {/* Escritorio: rejilla */}
          <div className="nut-week hide-mobile">
            <div className="nut-wh" />
            {dias.map((d) => (
              <div key={d} className={`nut-wh ${d === hoy ? 'hoy' : ''}`}><span className="d">{f(d, 'EEE').replace('.', '')}</span><span className="n">{f(d, 'd')}</span></div>
            ))}
            {visibles.map((m) => (
              <Fila key={m} m={m} dias={dias} hoy={hoy} huecos={huecos} tarjeta={tarjeta} onAdd={(d) => setSheet({ date: d, meal: m })} />
            ))}
          </div>

          {/* Móvil: lista por días */}
          <div className="only-mobile stack">
            {dias.map((d) => {
              const delDia = semana.filter((p) => p.date === d)
              return (
                <div key={d} className={`card nut-day ${d === hoy ? 'hoy' : ''}`}>
                  <div className="nut-day-head">
                    <b>{d === hoy ? 'Hoy · ' : ''}{f(d, "EEEE d")}</b>
                    <Button size="sm" variant="ghost" icon={Plus} onClick={() => setSheet({ date: d, meal: 'comida' })}>Añadir</Button>
                  </div>
                  {delDia.length === 0 ? <span className="small faint">Nada pensado</span> : visibles.filter((m) => delDia.some((p) => p.meal === m)).map((m) => (
                    <div key={m} className="nut-mrow"><span className="lbl">{MEAL_LABEL[m]}</span><div className="items">{huecos(d, m).map(tarjeta)}</div></div>
                  ))}
                </div>
              )
            })}
          </div>

          {semana.length === 0 && (
            <Empty icon={CalendarDays} title="Semana sin menú" text="Pulsa en un hueco para poner un plato, o copia la semana anterior."
              action={<div className="row-wrap" style={{ justifyContent: 'center' }}><Button icon={Copy} onClick={copiarAnterior}>Copiar semana anterior</Button><Link to="/comidas/recetas"><Button variant="ghost">Ver recetas</Button></Link></div>} />
          )}
          {semana.length > 0 && (
            <div className="row-wrap small muted">
              <Badge>{semana.length} platos</Badge>
              <Badge tone="ok">{semana.filter((p) => p.cooked).length} cocinados</Badge>
              <span className="tiny faint">Al marcar ✓ un plato, se descuenta de la despensa.</span>
            </div>
          )}
        </>
      )}

      <PlanSheet open={!!sheet} onClose={() => setSheet(null)} plan={sheet?.plan} initial={sheet ? { date: sheet.date, meal: sheet.meal } : undefined} />
    </div>
  )
}

function Fila({ m, dias, hoy, huecos, tarjeta, onAdd }: {
  m: Meal; dias: string[]; hoy: string; huecos: (d: string, m: Meal) => MealPlan[]; tarjeta: (p: MealPlan) => React.ReactNode; onAdd: (d: string) => void
}) {
  return (
    <>
      <div className="nut-wm">{MEAL_LABEL[m]}</div>
      {dias.map((d) => (
        <div key={d} className={`nut-cell ${d === hoy ? 'hoy' : d < hoy ? 'pasado' : ''}`}>
          {huecos(d, m).map(tarjeta)}
          <button className="nut-add" onClick={() => onAdd(d)} aria-label={`Añadir ${MEAL_LABEL[m].toLowerCase()}`}><Plus size={16} /></button>
        </div>
      ))}
    </>
  )
}
