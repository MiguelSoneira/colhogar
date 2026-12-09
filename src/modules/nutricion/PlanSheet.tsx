// Panel para poner (o cambiar) un plato en el menú, con el aviso de lo que falta en la despensa.
import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, ShoppingCart, Trash2, ChefHat, Minus, Plus } from 'lucide-react'
import { api, useLoad } from '../../lib/api'
import { todayStr } from '../../lib/format'
import type { Meal, MealPlan } from '../../lib/types'
import { Sheet, Field, Input, Select, Segmented, PersonPicker, Button, IconButton, intenta, confirmar } from '../../ui'
import { MEALS, MEAL_LABEL, faltasPorPlan } from './calculo'
import { cargarDatos, alternarCocinado, anadirFaltas, textoFaltas } from './acciones'
import { diasDesde, f } from './util'

export function PlanSheet({ open, onClose, plan, initial }: {
  open: boolean; onClose: () => void; plan?: MealPlan | null; initial?: { date?: string; meal?: Meal; recipe_id?: string }
}) {
  const hoy = todayStr()
  const [date, setDate] = useState(hoy)
  const [meal, setMeal] = useState<Meal>('comida')
  const [modo, setModo] = useState<'receta' | 'libre'>('receta')
  const [recipeId, setRecipeId] = useState('')
  const [title, setTitle] = useState('')
  const [servings, setServings] = useState(2)
  const [forUser, setForUser] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setDate(plan?.date ?? initial?.date ?? hoy)
    setMeal(plan?.meal ?? initial?.meal ?? 'comida')
    setModo(plan && !plan.recipe_id ? 'libre' : 'receta')
    setRecipeId(plan?.recipe_id ?? initial?.recipe_id ?? '')
    setTitle(plan?.title ?? '')
    setServings(plan?.servings ?? 2)
    setForUser(plan ? plan.for_user : null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, plan?.id])

  const { data } = useLoad(async () => {
    if (!open) return null
    const [d, plans] = await Promise.all([cargarDatos(), api.list('meal_plan', { where: [['date', 'gte', hoy], ['cooked', 'eq', false]] })])
    return { ...d, plans }
  }, [open], ['meal_plan', 'pantry_items', 'recipes', 'recipe_ingredients'])

  const recipe = data?.recipes.find((r) => r.id === recipeId)
  useEffect(() => { if (recipe && !plan) setServings(recipe.servings) }, [recipe?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const faltas = useMemo(() => {
    if (!data || modo !== 'receta' || !recipeId || date < hoy) return null
    const cand = { id: '__nuevo', date, meal, recipe_id: recipeId, servings, cooked: false, created_at: plan?.created_at ?? '￿' }
    const others = data.plans.filter((p) => p.id !== plan?.id)
    return faltasPorPlan([...others, cand], data).get('__nuevo') ?? []
  }, [data, modo, recipeId, date, meal, servings, plan?.id, plan?.created_at, hoy])

  const sinIngredientes = !!recipe && data && !data.ingredients.some((i) => i.recipe_id === recipe.id)
  const valido = modo === 'receta' ? !!recipeId : !!title.trim()

  async function guardar() {
    if (!valido) return
    setBusy(true)
    const row = { date, meal, recipe_id: modo === 'receta' ? recipeId : null, title: modo === 'libre' ? title.trim() : null, servings, for_user: forUser }
    const ok = await intenta(() => (plan ? api.update('meal_plan', plan.id, row) : api.insert('meal_plan', row)), plan ? 'Guardado' : 'Añadido al menú')
    setBusy(false)
    if (ok) onClose()
  }
  async function borrar() {
    if (!plan || !(await confirmar('¿Quitar del menú?', { danger: true, ok: 'Quitar' }))) return
    if (await intenta(() => api.remove('meal_plan', plan.id), 'Quitado del menú') !== undefined) onClose()
  }

  const dias = diasDesde(hoy, 14)
  return (
    <Sheet open={open} onClose={onClose} title={plan ? 'Plato del menú' : 'Añadir al menú'}
      footer={<>
        {plan && <IconButton icon={Trash2} label="Quitar del menú" variant="danger" onClick={borrar} />}
        {plan && plan.recipe_id && <Button icon={ChefHat} variant={plan.cooked ? 'outline' : 'secondary'} onClick={async () => { await alternarCocinado(plan); onClose() }}>{plan.cooked ? 'Desmarcar cocinado' : 'Cocinado'}</Button>}
        <span className="grow" />
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button variant="primary" onClick={guardar} loading={busy} disabled={!valido}>{plan ? 'Guardar' : 'Añadir'}</Button>
      </>}>
      <Field label="Día">
        <div className="nut-days">
          {dias.map((d) => (
            <button key={d} type="button" className={d === date ? 'on' : ''} onClick={() => setDate(d)}>
              <span className="d">{d === hoy ? 'hoy' : f(d, 'EEE').replace('.', '')}</span><span className="n">{f(d, 'd')}</span>
            </button>
          ))}
        </div>
        {!dias.includes(date) && <span className="small muted">{f(date, "EEEE d 'de' MMMM")}</span>}
        <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} style={{ maxWidth: 200 }} />
      </Field>
      <Field label="Comida">
        <Segmented value={meal} onChange={setMeal} options={MEALS.map((m) => ({ value: m, label: MEAL_LABEL[m] }))} />
      </Field>
      <Field label="Qué">
        <Segmented value={modo} onChange={setModo} options={[{ value: 'receta', label: 'Receta' }, { value: 'libre', label: 'Texto libre' }]} />
      </Field>
      {modo === 'receta' ? (
        data && data.recipes.length === 0
          ? <p className="small muted">Aún no hay recetas. Usa texto libre o crea una en Recetas.</p>
          : <Select value={recipeId} onChange={(e) => setRecipeId(e.target.value)} placeholder="Elige una receta" options={(data?.recipes ?? []).map((r) => ({ value: r.id, label: r.name }))} />
      ) : (
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Sobras, cena fuera, bocadillos…" autoFocus />
      )}
      <div className="form-grid">
        <Field label="Raciones">
          <div className="row">
            <IconButton icon={Minus} label="Menos" variant="outline" onClick={() => setServings(Math.max(1, servings - 1))} />
            <Input type="number" min={1} value={servings} onChange={(e) => setServings(Math.max(1, Number(e.target.value) || 1))} style={{ textAlign: 'center', width: 70 }} />
            <IconButton icon={Plus} label="Más" variant="outline" onClick={() => setServings(servings + 1)} />
          </div>
        </Field>
        <Field label="Para quién"><PersonPicker value={forUser} onChange={setForUser} /></Field>
      </div>

      {faltas && faltas.length > 0 && (
        <div className="nut-aviso warn">
          <div className="row strong" style={{ color: 'var(--warning)' }}><AlertTriangle size={17} />Falta: {textoFaltas(faltas)}</div>
          <div><Button size="sm" icon={ShoppingCart} onClick={() => anadirFaltas(faltas)}>Añadir a la compra</Button></div>
        </div>
      )}
      {faltas && faltas.length === 0 && !sinIngredientes && (
        <div className="nut-aviso ok"><CheckCircle2 size={17} />Hay de todo en la despensa</div>
      )}
      {sinIngredientes && <p className="tiny faint">Esta receta no tiene ingredientes: no se puede mirar la despensa.</p>}
      {plan && date < hoy && !plan.cooked && <p className="tiny faint">Día pasado sin marcar como cocinado.</p>}
      {plan && <p className="tiny faint">Añadido el {f(plan.created_at.slice(0, 10), "d 'de' MMMM")}.</p>}
    </Sheet>
  )
}
