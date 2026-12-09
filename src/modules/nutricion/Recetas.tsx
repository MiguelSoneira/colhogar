// /comidas/recetas — recetas con ingredientes, calorías por ración y foto
import { useEffect, useMemo, useState } from 'react'
import { Search, Plus, Clock, Users, Flame, CalendarPlus, Pencil, Trash2, BookOpen, Link2, X, CheckCircle2, ChefHat } from 'lucide-react'
import { api, useList, useLoad } from '../../lib/api'
import type { Recipe, RecipeIngredient } from '../../lib/types'
import { Button, IconButton, Input, Textarea, Select, Field, Chip, Sheet, Empty, Loading, Badge, Attachments, intenta, confirmar } from '../../ui'
import { UNIDADES, buscaAlimento, canon, clave, gramosDe, macrosDe, normaliza, racionReceta, stockOf, cantidad as fmtCantidad } from './calculo'
import { PlanSheet } from './PlanSheet'
import { useFoods, nombreAlimento, n0, n1 } from './util'

type Ing = { key: string; name: string; quantity: string; unit: string; food_id: string | null; grams: string }
const nuevaFila = (): Ing => ({ key: crypto.randomUUID(), name: '', quantity: '', unit: 'g', food_id: null, grams: '' })

export default function Recetas() {
  const { data: recipes, loading } = useList('recipes', { order: [['name', 'asc']] })
  const { data: ings } = useList('recipe_ingredients')
  const { data: fotos } = useList('attachments', { where: [['entity_type', 'eq', 'receta'], ['kind', 'eq', 'foto']], order: [['created_at', 'asc']] })
  const [q, setQ] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [ver, setVer] = useState<string | null>(null)
  const [editar, setEditar] = useState<Recipe | 'nueva' | null>(null)
  const [alMenu, setAlMenu] = useState<string | null>(null)

  const tags = useMemo(() => [...new Set(recipes.flatMap((r) => r.tags ?? []))].sort((a, b) => a.localeCompare(b, 'es')), [recipes])
  const lista = recipes.filter((r) => {
    if (tag && !(r.tags ?? []).includes(tag)) return false
    if (!q.trim()) return true
    const nq = normaliza(q)
    return normaliza(r.name).includes(nq) || ings.some((i) => i.recipe_id === r.id && normaliza(i.name).includes(nq)) || (r.tags ?? []).some((t) => normaliza(t).includes(nq))
  })
  const fotoDe = (id: string) => fotos.find((a) => a.entity_id === id)?.storage_path
  const receta = recipes.find((r) => r.id === ver) ?? null

  return (
    <div className="stack-lg">
      <div className="nut-toolbar">
        <div className="grow" style={{ maxWidth: 420 }}><Input icon={Search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Busca por nombre o ingrediente" /></div>
        <Button variant="primary" icon={Plus} onClick={() => setEditar('nueva')}>Nueva receta</Button>
      </div>
      {tags.length > 0 && (
        <div className="row-wrap">
          <Chip on={!tag} onClick={() => setTag(null)}>Todas</Chip>
          {tags.map((t) => <Chip key={t} on={tag === t} onClick={() => setTag(tag === t ? null : t)}>{t}</Chip>)}
        </div>
      )}

      {loading ? <Loading /> : recipes.length === 0 ? (
        <Empty icon={BookOpen} title="Sin recetas todavía" text="Guarda vuestros platos de siempre para ponerlos en el menú en un toque." action={<Button variant="primary" icon={Plus} onClick={() => setEditar('nueva')}>Nueva receta</Button>} />
      ) : lista.length === 0 ? (
        <Empty icon={Search} title="Nada con esa búsqueda" action={<Button onClick={() => { setQ(''); setTag(null) }}>Quitar filtros</Button>} />
      ) : (
        <div className="grid-3">
          {lista.map((r) => (
            <div key={r.id} className="card clickable nut-rcard" onClick={() => setVer(r.id)}>
              <div className="nut-rphoto">{fotoDe(r.id) ? <Foto path={fotoDe(r.id)!} alt={r.name} /> : <ChefHat size={34} strokeWidth={1.5} />}</div>
              <div className="nut-rbody">
                <h3 style={{ fontSize: '1.02rem' }}>{r.name}</h3>
                <div className="nut-meta">
                  {r.prep_minutes ? <span><Clock size={14} />{r.prep_minutes} min</span> : null}
                  <span><Users size={14} />{r.servings} rac.</span>
                  {r.kcal_per_serving ? <span><Flame size={14} />{n0(r.kcal_per_serving)} kcal/rac.</span> : null}
                </div>
                {(r.tags ?? []).length > 0 && <div className="row-wrap">{r.tags.map((t) => <Badge key={t}>{t}</Badge>)}</div>}
                <div style={{ marginTop: 'auto' }}>
                  <Button size="sm" icon={CalendarPlus} onClick={(e) => { e.stopPropagation(); setAlMenu(r.id) }}>Al menú</Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <FichaReceta receta={receta} ings={ings.filter((i) => i.recipe_id === receta?.id)} onClose={() => setVer(null)}
        onEdit={() => { setEditar(receta); setVer(null) }} onMenu={() => receta && setAlMenu(receta.id)} />
      <EditarReceta open={!!editar} receta={editar === 'nueva' ? null : editar} ings={ings} onClose={(id) => { setEditar(null); if (id) setVer(id) }} />
      <PlanSheet open={!!alMenu} onClose={() => setAlMenu(null)} initial={alMenu ? { recipe_id: alMenu, meal: 'comida' } : undefined} />
    </div>
  )
}

function Foto({ path, alt }: { path: string; alt: string }) {
  const [url, setUrl] = useState('')
  useEffect(() => { api.fileUrl(path).then(setUrl).catch(() => setUrl('')) }, [path])
  return url ? <img src={url} alt={alt} loading="lazy" /> : null
}

/* ───────── Ficha ───────── */
function FichaReceta({ receta, ings, onClose, onEdit, onMenu }: { receta: Recipe | null; ings: RecipeIngredient[]; onClose: () => void; onEdit: () => void; onMenu: () => void }) {
  const { byId } = useFoods()
  const { data: pantry } = useList('pantry_items')
  const stock = useMemo(() => stockOf(pantry), [pantry])
  if (!receta) return null
  const rac = racionReceta(receta, ings, byId)
  const sinAlimento = ings.filter((i) => !i.food_id).length

  async function borrar() {
    if (!receta || !(await confirmar(`¿Borrar «${receta.name}»?`, { detail: 'Los platos del menú que la usan se quedan con el nombre como texto.', danger: true }))) return
    const ok = await intenta(async () => {
      await api.updateWhere('meal_plan', [['recipe_id', 'eq', receta.id]], { recipe_id: null, title: receta.name })
      await api.removeWhere('recipe_ingredients', [['recipe_id', 'eq', receta.id]])
      await api.remove('recipes', receta.id)
      return true
    }, 'Receta borrada')
    if (ok) onClose()
  }

  return (
    <Sheet open onClose={onClose} title={receta.name} wide
      footer={<>
        <IconButton icon={Trash2} label="Borrar receta" variant="danger" onClick={borrar} />
        <span className="grow" />
        <Button icon={Pencil} onClick={onEdit}>Editar</Button>
        <Button variant="primary" icon={CalendarPlus} onClick={onMenu}>Al menú</Button>
      </>}>
      <div className="nut-meta">
        {receta.prep_minutes ? <span><Clock size={15} />{receta.prep_minutes} min</span> : null}
        <span><Users size={15} />{receta.servings} {receta.servings === 1 ? 'ración' : 'raciones'}</span>
        {(receta.tags ?? []).map((t) => <Badge key={t}>{t}</Badge>)}
      </div>
      {rac.kcal > 0 && (
        <div className="stack-sm">
          <div className="nut-macro-grid">
            <div><b>{n0(rac.kcal)}</b><span>kcal</span></div>
            <div><b>{n1(rac.protein)} g</b><span>Proteína</span></div>
            <div><b>{n1(rac.carbs)} g</b><span>Hidratos</span></div>
            <div><b>{n1(rac.fat)} g</b><span>Grasa</span></div>
          </div>
          <span className="tiny faint">Por ración{sinAlimento ? ` · ${sinAlimento} ingrediente${sinAlimento > 1 ? 's' : ''} sin alimento no suma${sinAlimento > 1 ? 'n' : ''}` : ''}</span>
        </div>
      )}
      <Attachments entityType="receta" entityId={receta.id} allow={['foto']} />
      <div>
        <h3 style={{ marginBottom: 8 }}>Ingredientes</h3>
        {ings.length === 0 ? <p className="small faint">Sin ingredientes.</p> : (
          <div className="list">
            {ings.map((i) => {
              const c = canon(i.unit)
              const hay = c ? stock.stock.get(clave(i.name) + '|' + c[0]) : undefined
              const ok = hay !== undefined && hay >= i.quantity * c![1]
              return (
                <div key={i.id} className="list-item" style={{ padding: '8px 2px' }}>
                  <span className="grow">{i.name}</span>
                  {ok && <span title="Hay en la despensa" style={{ color: 'var(--success)', display: 'inline-flex' }}><CheckCircle2 size={15} /></span>}
                  <span className="num muted">{c ? fmtCantidad(i.quantity * c[1], c[0]) : i.unit}</span>
                </div>
              )
            })}
          </div>
        )}
      </div>
      {receta.instructions && (
        <div>
          <h3 style={{ marginBottom: 8 }}>Preparación</h3>
          <p className="nut-instr">{receta.instructions}</p>
        </div>
      )}
    </Sheet>
  )
}

/* ───────── Alta y edición ───────── */
function EditarReceta({ open, receta, ings, onClose }: { open: boolean; receta: Recipe | null; ings: RecipeIngredient[]; onClose: (id?: string) => void }) {
  const { foods, byId } = useFoods()
  const [name, setName] = useState('')
  const [servings, setServings] = useState('2')
  const [mins, setMins] = useState('')
  const [tags, setTags] = useState('')
  const [instr, setInstr] = useState('')
  const [filas, setFilas] = useState<Ing[]>([nuevaFila()])
  const [busy, setBusy] = useState(false)
  const { data: todasTags } = useLoad(async () => [...new Set((await api.list('recipes')).flatMap((r) => r.tags ?? []))], [open])

  useEffect(() => {
    if (!open) return
    setName(receta?.name ?? ''); setServings(String(receta?.servings ?? 2)); setMins(receta?.prep_minutes ? String(receta.prep_minutes) : '')
    setTags((receta?.tags ?? []).join(', ')); setInstr(receta?.instructions ?? '')
    const mias = receta ? ings.filter((i) => i.recipe_id === receta.id) : []
    setFilas(mias.length ? mias.map((i) => ({ key: i.id, name: i.name, quantity: String(i.quantity), unit: i.unit, food_id: i.food_id, grams: i.grams != null ? String(i.grams) : '' })) : [nuevaFila(), nuevaFila(), nuevaFila()])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, receta?.id])

  const set = (k: string, patch: Partial<Ing>) => setFilas((fs) => fs.map((x) => (x.key === k ? { ...x, ...patch } : x)))
  const ingRows = (rid: string) => filas.filter((x) => x.name.trim() && (Number(x.quantity.replace(',', '.')) > 0 || !canon(x.unit)))
    .map((x) => ({ recipe_id: rid, name: x.name.trim(), quantity: Number(x.quantity.replace(',', '.')) || 0, unit: x.unit, food_id: x.food_id, grams: x.grams ? Number(x.grams.replace(',', '.')) : null }))

  const kcalRacion = useMemo(() => {
    const s = Math.max(1, Number(servings) || 1)
    let k = 0
    for (const x of filas) {
      const food = x.food_id ? byId.get(x.food_id) : undefined
      if (!food) continue
      const g = gramosDe({ quantity: Number(x.quantity.replace(',', '.')) || 0, unit: x.unit, grams: x.grams ? Number(x.grams.replace(',', '.')) : null }, food)
      k += macrosDe(food, g).kcal
    }
    return Math.round(k / s)
  }, [filas, servings, byId])

  async function guardar() {
    if (!name.trim()) return
    setBusy(true)
    const row = {
      name: name.trim(), servings: Math.max(1, Number(servings) || 1), prep_minutes: mins ? Number(mins) : null, instructions: instr.trim() || null,
      tags: [...new Set(tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))], kcal_per_serving: kcalRacion || null,
    }
    const id = await intenta(async () => {
      let rid = receta?.id
      if (rid) await api.update('recipes', rid, row)
      else rid = (await api.insert('recipes', row)).id
      await api.removeWhere('recipe_ingredients', [['recipe_id', 'eq', rid!]])
      const rows = ingRows(rid!)
      if (rows.length) await api.insertMany('recipe_ingredients', rows)
      return rid
    }, 'Receta guardada')
    setBusy(false)
    if (id) onClose(id)
  }

  const tagSet = tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
  return (
    <Sheet open={open} onClose={() => onClose()} title={receta ? 'Editar receta' : 'Nueva receta'} wide
      footer={<><Button variant="ghost" onClick={() => onClose()}>Cancelar</Button><Button variant="primary" onClick={guardar} loading={busy} disabled={!name.trim()}>Guardar</Button></>}>
      <div className="form-grid">
        <Field label="Nombre" full><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Salmón al horno con patatas" autoFocus={!receta} /></Field>
        <Field label="Raciones"><Input type="number" min={1} value={servings} onChange={(e) => setServings(e.target.value)} /></Field>
        <Field label="Minutos"><Input type="number" min={0} value={mins} onChange={(e) => setMins(e.target.value)} placeholder="30" /></Field>
        <Field label="Etiquetas" full hint="Separadas por comas">
          <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="pescado, rápida, horno" />
          {(todasTags ?? []).filter((t) => !tagSet.includes(t)).length > 0 && (
            <div className="row-wrap" style={{ marginTop: 4 }}>
              {(todasTags ?? []).filter((t) => !tagSet.includes(t)).map((t) => <Chip key={t} onClick={() => setTags([...tagSet, t].join(', '))}>+ {t}</Chip>)}
            </div>
          )}
        </Field>
      </div>

      <div className="stack-sm">
        <div className="between"><h3>Ingredientes</h3>{kcalRacion > 0 && <Badge tone="primary"><Flame size={12} />{n0(kcalRacion)} kcal por ración</Badge>}</div>
        <div className="nut-ing hide-mobile">
          <span className="nut-ing-head">Ingrediente</span><span className="nut-ing-head">Cantidad</span><span className="nut-ing-head">Unidad</span><span className="nut-ing-head g">Gramos</span><span />
        </div>
        <datalist id="nut-foods">{foods.map((f) => <option key={f.id} value={f.name} />)}</datalist>
        {filas.map((x) => {
          const food = x.food_id ? byId.get(x.food_id) : undefined
          const gAuto = gramosDe({ quantity: Number(x.quantity.replace(',', '.')) || 0, unit: x.unit, grams: null }, food)
          return (
            <div key={x.key} className="nut-ing">
              <Input value={x.name} placeholder="Salmón" list="nut-foods"
                onChange={(e) => { const v = e.target.value; const m = buscaAlimento(v, foods); set(x.key, { name: v, food_id: m?.id ?? (x.food_id && buscaAlimento(x.name, foods)?.id === x.food_id ? null : x.food_id) }) }} />
              <Input inputMode="decimal" value={x.quantity} onChange={(e) => set(x.key, { quantity: e.target.value })} placeholder="400" />
              <Select value={x.unit} onChange={(e) => set(x.key, { unit: e.target.value })}
                options={(UNIDADES.includes(x.unit) ? UNIDADES : [x.unit, ...UNIDADES]).map((u) => ({ value: u, label: u }))} />
              <span className="g"><Input inputMode="decimal" value={x.grams} onChange={(e) => set(x.key, { grams: e.target.value })} placeholder={gAuto ? String(Math.round(gAuto)) : '—'} title="Gramos para calcular calorías" /></span>
              <IconButton icon={X} label="Quitar ingrediente" onClick={() => setFilas(filas.length > 1 ? filas.filter((y) => y.key !== x.key) : [nuevaFila()])} />
              {x.name.trim() && (
                <div className="nut-ing-sub">
                  <Link2 size={13} />
                  {food ? (
                    <>
                      <span>{nombreAlimento(food)} · {n0(food.kcal_100)} kcal/100 g</span>
                      <button type="button" className="btn ghost sm" style={{ height: 24, padding: '0 6px' }} onClick={() => set(x.key, { food_id: null })}>Quitar</button>
                    </>
                  ) : (
                    <input className="input" list="nut-foods" placeholder="Vincular alimento para las calorías"
                      onChange={(e) => { const m = foods.find((f) => f.name === e.target.value); if (m) set(x.key, { food_id: m.id }) }} />
                  )}
                </div>
              )}
            </div>
          )
        })}
        <div><Button size="sm" icon={Plus} variant="ghost" onClick={() => setFilas([...filas, nuevaFila()])}>Otro ingrediente</Button></div>
      </div>

      <Field label="Preparación"><Textarea rows={7} value={instr} onChange={(e) => setInstr(e.target.value)} placeholder={'1. Precalienta el horno a 200 °C.\n2. …'} /></Field>
      {receta ? <Attachments entityType="receta" entityId={receta.id} allow={['foto']} /> : <p className="tiny faint">La foto se añade después de guardar.</p>}
    </Sheet>
  )
}
