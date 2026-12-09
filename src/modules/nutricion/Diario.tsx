// /salud — diario de comidas: lo comido frente al objetivo
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, Copy, ChefHat, Search, Barcode, Globe, Trash2, PenLine, Target, ChevronLeft } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer, Cell } from 'recharts'
import { api, useList, useLoad } from '../../lib/api'
import { useSession } from '../../lib/session'
import { addDaysStr, todayStr } from '../../lib/format'
import type { Food, FoodLog, Meal } from '../../lib/types'
import { Card, Button, IconButton, Input, Field, Select, Segmented, Sheet, Progress, Empty, Loading, Badge, intenta, confirmar, toast } from '../../ui'
import { MEALS, MEAL_LABEL, ZERO, macrosDe, normaliza, racionReceta, r1, suma, type Macros } from './calculo'
import { objetivoDiario } from './objetivo'
import { Anillo, DayNav, PersonaToggle } from './comun'
import { f, nombreAlimento, n0, pesoDe, useFoods, usePersona } from './util'

const COLOR = { kcal: 'var(--primary)', protein: 'var(--accent)', carbs: 'var(--info)', fat: 'var(--warning)' }
function comidaPorHora(): Meal {
  const h = new Date().getHours() + new Date().getMinutes() / 60
  return h < 11 ? 'desayuno' : h < 13 ? 'almuerzo' : h < 16.5 ? 'comida' : h < 19.5 ? 'merienda' : 'cena'
}

export default function Diario() {
  const s = useSession()
  const { uid, setUid, mia } = usePersona()
  const [params] = useSearchParams()
  const [dia, setDia] = useState(params.get('fecha') ?? todayStr())
  const [add, setAdd] = useState<Meal | null>(null)
  const [receta, setReceta] = useState(false)
  const [edit, setEdit] = useState<FoodLog | null>(null)

  const { data: logs, loading } = useList('food_logs', { where: [['user_id', 'eq', uid], ['date', 'gte', addDaysStr(dia, -6)], ['date', 'lte', dia]] }, [uid, dia])
  const { data: obj } = useLoad(async () => {
    const [p, peso] = await Promise.all([api.list('health_profiles', { where: [['user_id', 'eq', uid]] }), pesoDe(uid)])
    return objetivoDiario(p[0], peso?.kg)
  }, [uid], ['health_profiles', 'body_metrics'])

  const hoyLogs = logs.filter((l) => l.date === dia)
  const total = hoyLogs.reduce<Macros>((a, l) => suma(a, l), ZERO)
  const semana = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = addDaysStr(dia, i - 6)
    return { d, label: f(d, 'EEEEEE'), kcal: Math.round(logs.filter((l) => l.date === d).reduce((a, l) => a + l.kcal, 0)) }
  }), [logs, dia])
  const conDatos = semana.filter((x) => x.kcal > 0)
  const media = conDatos.length ? Math.round(conDatos.reduce((a, x) => a + x.kcal, 0) / conDatos.length) : 0

  async function copiarAyer() {
    const ayer = await api.list('food_logs', { where: [['user_id', 'eq', uid], ['date', 'eq', addDaysStr(dia, -1)]] })
    if (!ayer.length) { toast('El día anterior no tiene nada apuntado', 'error'); return }
    if (hoyLogs.length && !(await confirmar('¿Copiar el día anterior?', { detail: `Se añaden ${ayer.length} alimentos a lo que ya hay.`, ok: 'Copiar' }))) return
    await intenta(() => api.insertMany('food_logs', ayer.map(({ id: _i, household_id: _h, ...l }) => ({ ...l, date: dia }))), `Copiados ${ayer.length} alimentos`)
  }

  const kcalObj = obj?.kcal ?? null
  const resto = kcalObj != null ? kcalObj - total.kcal : null
  return (
    <div className="stack-lg">
      <div className="nut-toolbar">
        <PersonaToggle uid={uid} onChange={setUid} />
        <DayNav value={dia} onChange={setDia} />
      </div>

      <Card>
        <div className="nut-sum">
          <Anillo value={total.kcal} max={kcalObj} size={150} stroke={13}>
            <span className="nut-ring-big">{n0(total.kcal)}</span>
            <span className="tiny muted">{kcalObj ? `de ${n0(kcalObj)} kcal` : 'kcal'}</span>
          </Anillo>
          <div className="stack">
            <div className="between" style={{ flexWrap: 'wrap' }}>
              {resto == null ? (
                <span className="small muted">Sin objetivo todavía</span>
              ) : resto >= 0 ? (
                <span><b className="num" style={{ fontSize: '1.15rem' }}>{n0(resto)} kcal</b> <span className="muted small">por comer</span></span>
              ) : (
                <span><b className="num" style={{ fontSize: '1.15rem', color: 'var(--danger)' }}>{n0(-resto)} kcal</b> <span className="muted small">por encima</span></span>
              )}
              {kcalObj == null && mia && <Link to="/salud/objetivos"><Button size="sm" icon={Target}>Calcular objetivo</Button></Link>}
            </div>
            <div className="nut-macros">
              <MacroBar label="Proteína" v={total.protein} max={obj?.protein ?? null} color={COLOR.protein} />
              <MacroBar label="Hidratos" v={total.carbs} max={obj?.carbs ?? null} color={COLOR.carbs} />
              <MacroBar label="Grasa" v={total.fat} max={obj?.fat ?? null} color={COLOR.fat} />
            </div>
          </div>
        </div>
      </Card>

      {mia && (
        <div className="row-wrap">
          <Button variant="primary" icon={Plus} onClick={() => setAdd(comidaPorHora())}>Añadir alimento</Button>
          <Button icon={ChefHat} onClick={() => setReceta(true)}>Ración de receta</Button>
          <Button icon={Copy} variant="outline" onClick={copiarAyer}>Copiar del día anterior</Button>
        </div>
      )}

      {loading && !logs.length ? <Loading /> : (
        <div className="nut-meals">
          {MEALS.map((m) => {
            const items = hoyLogs.filter((l) => l.meal === m)
            if (!items.length && (m === 'almuerzo' || m === 'snack') && !mia) return null
            const k = items.reduce((a, l) => a + l.kcal, 0)
            return (
              <Card key={m} title={<>{MEAL_LABEL[m]}{items.length > 0 && <span className="muted small num" style={{ fontWeight: 600 }}>· {n0(k)} kcal</span>}</>}
                action={mia ? <IconButton icon={Plus} label={`Añadir a ${MEAL_LABEL[m].toLowerCase()}`} size="sm" onClick={() => setAdd(m)} /> : undefined}>
                {items.length === 0 ? <span className="small faint">{mia ? 'Nada apuntado' : 'Nada'}</span> : (
                  <div>
                    {items.map((l) => (
                      <div key={l.id} className="nut-log" onClick={() => mia && setEdit(l)} style={{ cursor: mia ? 'pointer' : 'default' }}>
                        <div className="grow">
                          <div className="ellipsis">{l.name}</div>
                          <div className="tiny faint num">{n0(l.grams)} g · P {r1(l.protein)} · H {r1(l.carbs)} · G {r1(l.fat)}</div>
                        </div>
                        <span className="k">{n0(l.kcal)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}

      {!loading && hoyLogs.length === 0 && !mia && <Empty title={`${s.name(uid)} no ha apuntado nada este día`} />}

      <Card title="Últimos 7 días" action={media > 0 ? <Badge>media {n0(media)} kcal</Badge> : undefined}>
        <div className="nut-chart sm">
          <ResponsiveContainer>
            <BarChart data={semana} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'var(--text-3)', fontSize: 12 }} />
              <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--text-3)', fontSize: 11 }} />
              <Tooltip cursor={{ fill: 'var(--surface-2)' }} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12 }}
                labelFormatter={(_l, p) => (p?.[0] ? f(String((p[0].payload as { d: string }).d), "EEEE d 'de' MMMM") : '')} formatter={(v) => [`${n0(Number(v))} kcal`, 'Comido']} />
              {kcalObj && <ReferenceLine y={kcalObj} stroke="var(--text-3)" strokeDasharray="4 4" />}
              <Bar dataKey="kcal" radius={[8, 8, 0, 0]} maxBarSize={42}>
                {semana.map((x) => <Cell key={x.d} fill={x.d === dia ? 'var(--primary)' : kcalObj && x.kcal > kcalObj * 1.05 ? 'var(--warning)' : 'color-mix(in srgb, var(--primary) 45%, transparent)'} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {mia && <AddFood open={!!add} meal={add ?? 'comida'} date={dia} onClose={() => setAdd(null)} />}
      {mia && <RacionReceta open={receta} date={dia} onClose={() => setReceta(false)} />}
      <EditLog log={edit} onClose={() => setEdit(null)} />
    </div>
  )
}

function MacroBar({ label, v, max, color }: { label: string; v: number; max: number | null; color: string }) {
  return (
    <div className="nut-macro">
      <span className="tiny muted strong" style={{ textTransform: 'uppercase', letterSpacing: '.04em' }}>{label}</span>
      <span className="v">{n0(v)}<span className="muted small" style={{ fontWeight: 500 }}>{max ? ` / ${n0(max)} g` : ' g'}</span></span>
      <Progress value={v} max={max ?? Math.max(v, 1)} color={max && v > max * 1.1 ? 'var(--danger)' : color} />
    </div>
  )
}

/* ───────── Añadir alimento ───────── */
type Cand = Food & { off?: boolean }
interface OffProduct { code?: string; product_name?: string; brands?: string; serving_quantity?: number | string; nutriments?: Record<string, number | string | undefined> }
const numOff = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0 }
function deOff(p: OffProduct): Cand | null {
  const nu = p.nutriments ?? {}
  const kcal = nu['energy-kcal_100g'] != null ? numOff(nu['energy-kcal_100g']) : nu['energy_100g'] != null ? numOff(nu['energy_100g']) / 4.184 : null
  if (!p.product_name?.trim() || kcal == null) return null
  const sq = numOff(p.serving_quantity)
  return {
    id: 'off:' + (p.code ?? p.product_name), household_id: null, name: p.product_name.trim(), brand: p.brands?.split(',')[0]?.trim() || null, barcode: p.code ?? null,
    kcal_100: Math.round(kcal), protein_100: r1(numOff(nu.proteins_100g)), carbs_100: r1(numOff(nu.carbohydrates_100g)), fat_100: r1(numOff(nu.fat_100g)),
    fiber_100: nu.fiber_100g != null ? r1(numOff(nu.fiber_100g)) : null, portion_g: sq > 0 ? sq : null, portion_name: sq > 0 ? '1 ración' : null, source: 'openfoodfacts', off: true,
  }
}
const OFF_FIELDS = 'code,product_name,brands,nutriments,serving_quantity'
async function buscarOff(q: string, signal: AbortSignal): Promise<Cand[]> {
  if (/^\d{8,14}$/.test(q)) {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${q}.json?fields=${OFF_FIELDS}`, { signal })
    if (!r.ok) return []
    const j = (await r.json()) as { status?: number; product?: OffProduct }
    const c = j.product ? deOff({ ...j.product, code: j.product.code ?? q }) : null
    return c ? [c] : []
  }
  const r = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&json=1&page_size=20&fields=${OFF_FIELDS}`, { signal })
  if (!r.ok) throw new Error('Open Food Facts no responde')
  const j = (await r.json()) as { products?: OffProduct[] }
  return (j.products ?? []).map(deOff).filter((x): x is Cand => !!x)
}

function AddFood({ open, meal, date, onClose }: { open: boolean; meal: Meal; date: string; onClose: () => void }) {
  const s = useSession()
  const { foods } = useFoods()
  const [paso, setPaso] = useState<'buscar' | 'cantidad' | 'manual'>('buscar')
  const [q, setQ] = useState('')
  const [elegido, setElegido] = useState<Cand | null>(null)
  const [off, setOff] = useState<{ q: string; res: Cand[]; loading: boolean; error?: string }>({ q: '', res: [], loading: false })
  const [recientes, setRecientes] = useState<string[]>([])
  const [m, setM] = useState<Meal>(meal)
  const [g, setG] = useState('100')
  const [busy, setBusy] = useState(false)
  const ctrl = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!open) return
    setPaso('buscar'); setQ(''); setElegido(null); setM(meal); setOff({ q: '', res: [], loading: false })
    api.list('food_logs', { where: [['user_id', 'eq', s.uid], ['date', 'gte', addDaysStr(todayStr(), -30)]], order: [['date', 'desc']], limit: 300 })
      .then((ls) => setRecientes([...new Set(ls.map((l) => l.food_id).filter((x): x is string => !!x))].slice(0, 12)))
  }, [open, meal, s.uid])

  // Open Food Facts, con un respiro al escribir
  useEffect(() => {
    const t = q.trim()
    if (!open || t.length < 3) { setOff({ q: '', res: [], loading: false }); return }
    const h = setTimeout(() => {
      ctrl.current?.abort()
      const c = new AbortController(); ctrl.current = c
      setOff({ q: t, res: [], loading: true })
      buscarOff(t, c.signal)
        .then((res) => setOff({ q: t, res, loading: false }))
        .catch((e) => { if (e?.name !== 'AbortError') setOff({ q: t, res: [], loading: false, error: 'No se ha podido buscar en Open Food Facts' }) })
    }, 650)
    return () => clearTimeout(h)
  }, [q, open])

  const locales = useMemo(() => {
    const nq = normaliza(q.trim())
    if (!nq) return recientes.map((id) => foods.find((x) => x.id === id)).filter((x): x is Food => !!x)
    if (/^\d{8,14}$/.test(nq)) return foods.filter((x) => x.barcode === nq)
    const words = nq.split(' ')
    return foods
      .filter((x) => { const n = normaliza(nombreAlimento(x)); return words.every((w) => n.includes(w)) })
      .sort((a, b) => Number(!normaliza(a.name).startsWith(nq)) - Number(!normaliza(b.name).startsWith(nq)) || a.name.length - b.name.length)
      .slice(0, 30)
  }, [q, foods, recientes])
  const offNuevos = off.res.filter((c) => !foods.some((x) => x.barcode && x.barcode === c.barcode))

  function elegir(c: Cand) {
    setElegido(c)
    setG(String(c.portion_g ? Math.round(c.portion_g) : 100))
    setPaso('cantidad')
  }
  const grams = Number(g.replace(',', '.')) || 0
  const mac = elegido ? macrosDe(elegido, grams) : ZERO

  async function guardar() {
    if (!elegido || grams <= 0) return
    setBusy(true)
    const ok = await intenta(async () => {
      let food: Food = elegido
      if (elegido.off) {
        const ya = elegido.barcode ? (await api.list('foods', { where: [['barcode', 'eq', elegido.barcode]], limit: 1 }))[0] : undefined
        if (ya) food = ya
        else {
          const { id: _i, off: _o, household_id: _h, ...row } = elegido
          food = await api.insert('foods', row)
        }
      }
      await api.insert('food_logs', { date, meal: m, food_id: food.id, name: nombreAlimento(food), grams, ...macrosDe(food, grams) })
      return true
    }, 'Apuntado')
    setBusy(false)
    if (ok) onClose()
  }

  const titulo = paso === 'buscar' ? `Añadir a ${MEAL_LABEL[m].toLowerCase()}` : paso === 'manual' ? 'Alimento nuevo' : elegido?.name ?? ''
  return (
    <Sheet open={open} onClose={onClose} title={titulo}
      footer={paso === 'cantidad' ? <>
        <Button variant="ghost" icon={ChevronLeft} onClick={() => setPaso('buscar')}>Otro</Button>
        <span className="grow" />
        <Button variant="primary" onClick={guardar} loading={busy} disabled={grams <= 0}>Apuntar</Button>
      </> : undefined}>
      {paso === 'buscar' && (
        <>
          <Input icon={/^\d+$/.test(q.trim()) ? Barcode : Search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Busca un alimento o escribe el código de barras" autoFocus />
          {!q.trim() && locales.length > 0 && <span className="tiny faint strong" style={{ textTransform: 'uppercase', letterSpacing: '.05em' }}>Recientes</span>}
          <div>
            {locales.map((x) => <Resultado key={x.id} c={x} onClick={() => elegir(x)} />)}
            {q.trim() && locales.length === 0 && !off.loading && offNuevos.length === 0 && <p className="small faint">Nada en vuestros alimentos.</p>}
          </div>
          {q.trim().length >= 3 && (
            <div className="stack-sm">
              <span className="tiny faint strong row" style={{ textTransform: 'uppercase', letterSpacing: '.05em' }}><Globe size={13} />Open Food Facts</span>
              {off.loading && <div className="row small muted"><span className="spinner" style={{ width: 16, height: 16 }} />Buscando…</div>}
              {off.error && <p className="small" style={{ color: 'var(--danger)' }}>{off.error}</p>}
              {!off.loading && !off.error && off.q && offNuevos.length === 0 && <p className="small faint">Sin resultados nuevos.</p>}
              <div>{offNuevos.map((x) => <Resultado key={x.id} c={x} onClick={() => elegir(x)} />)}</div>
            </div>
          )}
          <Button variant="ghost" icon={PenLine} onClick={() => setPaso('manual')}>Crear alimento a mano</Button>
        </>
      )}

      {paso === 'cantidad' && elegido && (
        <>
          <div className="row-wrap">
            {elegido.brand && <Badge>{elegido.brand}</Badge>}
            <Badge tone={elegido.source === 'base' ? 'primary' : elegido.source === 'openfoodfacts' ? 'info' : undefined}>{elegido.source === 'base' ? 'Básico' : elegido.source === 'openfoodfacts' ? 'Open Food Facts' : 'Propio'}</Badge>
            <span className="tiny faint">{n0(elegido.kcal_100)} kcal por 100 g</span>
          </div>
          <Field label="Comida">
            <Segmented value={m} onChange={setM} options={MEALS.map((x) => ({ value: x, label: MEAL_LABEL[x] }))} />
          </Field>
          <Field label="Cantidad (g)">
            <Input type="number" inputMode="decimal" min={0} value={g} onChange={(e) => setG(e.target.value)} style={{ fontSize: '1.2rem', fontWeight: 700, maxWidth: 160 }} />
            <div className="row-wrap" style={{ marginTop: 6 }}>
              {elegido.portion_g && [1, 2].map((k) => (
                <button key={k} type="button" className={`chip ${grams === Math.round(elegido.portion_g! * k) ? 'on' : ''}`} onClick={() => setG(String(Math.round(elegido.portion_g! * k)))}>
                  {k === 1 ? elegido.portion_name ?? '1 ración' : `${k} × ${(elegido.portion_name ?? 'ración').replace(/^1\s+/, '')}`} <span className="nut-chip-g faint">{Math.round(elegido.portion_g! * k)} g</span>
                </button>
              ))}
              {[50, 100, 150, 200].map((v) => <button key={v} type="button" className={`chip ${grams === v ? 'on' : ''}`} onClick={() => setG(String(v))}>{v} g</button>)}
            </div>
          </Field>
          <div className="nut-macro-grid">
            <div><b style={{ color: COLOR.kcal }}>{n0(mac.kcal)}</b><span>kcal</span></div>
            <div><b>{r1(mac.protein)}</b><span>Proteína</span></div>
            <div><b>{r1(mac.carbs)}</b><span>Hidratos</span></div>
            <div><b>{r1(mac.fat)}</b><span>Grasa</span></div>
          </div>
        </>
      )}

      {paso === 'manual' && <AlimentoManual inicial={q} onVolver={() => setPaso('buscar')} onCreado={elegir} />}
    </Sheet>
  )
}

function Resultado({ c, onClick }: { c: Cand; onClick: () => void }) {
  return (
    <div className="nut-res" onClick={onClick}>
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="ellipsis">{c.name}</div>
        <div className="tiny faint ellipsis">{[c.brand, c.portion_name && c.portion_g ? `${c.portion_name} = ${Math.round(c.portion_g)} g` : null].filter(Boolean).join(' · ') || (c.source === 'base' ? 'Básico' : 'Propio')}</div>
      </div>
      <span className="small num muted" style={{ whiteSpace: 'nowrap' }}>{n0(c.kcal_100)} kcal</span>
    </div>
  )
}

function AlimentoManual({ inicial, onVolver, onCreado }: { inicial: string; onVolver: () => void; onCreado: (f: Food) => void }) {
  const [v, setV] = useState({ name: /^\d+$/.test(inicial) ? '' : inicial, brand: '', barcode: /^\d{8,14}$/.test(inicial) ? inicial : '', kcal: '', p: '', c: '', g: '', fib: '', pg: '', pn: '' })
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value })
  const num = (x: string) => Number(x.replace(',', '.')) || 0
  const ok = v.name.trim() && v.kcal !== ''
  async function crear() {
    if (!ok) return
    const fd = await intenta(() => api.insert('foods', {
      name: v.name.trim(), brand: v.brand.trim() || null, barcode: v.barcode.trim() || null, kcal_100: num(v.kcal), protein_100: num(v.p), carbs_100: num(v.c), fat_100: num(v.g),
      fiber_100: v.fib ? num(v.fib) : null, portion_g: v.pg ? num(v.pg) : null, portion_name: v.pg ? v.pn.trim() || '1 ración' : null, source: 'manual',
    }), 'Alimento creado')
    if (fd) onCreado(fd)
  }
  return (
    <>
      <div className="form-grid">
        <Field label="Nombre" full><Input value={v.name} onChange={set('name')} placeholder="Hummus casero" autoFocus /></Field>
        <Field label="Marca"><Input value={v.brand} onChange={set('brand')} /></Field>
        <Field label="Código de barras"><Input inputMode="numeric" value={v.barcode} onChange={set('barcode')} /></Field>
      </div>
      <span className="tiny faint strong" style={{ textTransform: 'uppercase', letterSpacing: '.05em' }}>Por 100 g</span>
      <div className="form-grid">
        <Field label="Calorías (kcal)"><Input inputMode="decimal" value={v.kcal} onChange={set('kcal')} /></Field>
        <Field label="Proteína (g)"><Input inputMode="decimal" value={v.p} onChange={set('p')} /></Field>
        <Field label="Hidratos (g)"><Input inputMode="decimal" value={v.c} onChange={set('c')} /></Field>
        <Field label="Grasa (g)"><Input inputMode="decimal" value={v.g} onChange={set('g')} /></Field>
        <Field label="Fibra (g)"><Input inputMode="decimal" value={v.fib} onChange={set('fib')} /></Field>
      </div>
      <div className="form-grid">
        <Field label="Ración (g)"><Input inputMode="decimal" value={v.pg} onChange={set('pg')} placeholder="Opcional" /></Field>
        <Field label="Nombre de la ración"><Input value={v.pn} onChange={set('pn')} placeholder="1 tarrina" /></Field>
      </div>
      <div className="row"><Button variant="ghost" icon={ChevronLeft} onClick={onVolver}>Volver</Button><span className="grow" /><Button variant="primary" onClick={crear} disabled={!ok}>Crear y elegir</Button></div>
    </>
  )
}

/* ───────── Ración de receta ───────── */
function RacionReceta({ open, date, onClose }: { open: boolean; date: string; onClose: () => void }) {
  const { byId } = useFoods()
  const { data: recipes } = useList('recipes', { order: [['name', 'asc']] })
  const { data: ings } = useList('recipe_ingredients')
  const [rid, setRid] = useState('')
  const [n, setN] = useState('1')
  const [m, setM] = useState<Meal>('comida')
  useEffect(() => { if (open) { setRid(''); setN('1'); setM(comidaPorHora()) } }, [open])
  const r = recipes.find((x) => x.id === rid)
  const rac = r ? racionReceta(r, ings, byId) : null
  const k = Number(n.replace(',', '.')) || 0
  async function guardar() {
    if (!r || !rac || k <= 0) return
    const ok = await intenta(() => api.insert('food_logs', {
      date, meal: m, food_id: null, name: `${r.name}${k === 1 ? '' : ` (${k.toLocaleString('es-ES')} raciones)`}`, grams: Math.round(rac.grams * k),
      kcal: Math.round(rac.kcal * k), protein: r1(rac.protein * k), carbs: r1(rac.carbs * k), fat: r1(rac.fat * k),
    }), 'Apuntado')
    if (ok) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Ración de una receta"
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={guardar} disabled={!rac || k <= 0}>Apuntar</Button></>}>
      {recipes.length === 0 ? <Empty icon={ChefHat} title="Aún no hay recetas" action={<Link to="/comidas/recetas"><Button>Ir a recetas</Button></Link>} /> : (
        <>
          <Field label="Receta"><Select value={rid} onChange={(e) => setRid(e.target.value)} placeholder="Elige una receta" options={recipes.map((x) => ({ value: x.id, label: x.name }))} /></Field>
          <Field label="Comida"><Segmented value={m} onChange={setM} options={MEALS.map((x) => ({ value: x, label: MEAL_LABEL[x] }))} /></Field>
          <Field label="Raciones">
            <div className="row-wrap">
              {['0.5', '1', '1.5', '2'].map((v) => <button key={v} type="button" className={`chip ${n === v ? 'on' : ''}`} onClick={() => setN(v)}>{v.replace('.', ',')}</button>)}
              <Input inputMode="decimal" value={n} onChange={(e) => setN(e.target.value)} style={{ width: 90 }} />
            </div>
          </Field>
          {rac && (rac.kcal > 0 ? (
            <div className="nut-macro-grid">
              <div><b style={{ color: COLOR.kcal }}>{n0(rac.kcal * k)}</b><span>kcal</span></div>
              <div><b>{r1(rac.protein * k)}</b><span>Proteína</span></div>
              <div><b>{r1(rac.carbs * k)}</b><span>Hidratos</span></div>
              <div><b>{r1(rac.fat * k)}</b><span>Grasa</span></div>
            </div>
          ) : <p className="small faint">Esta receta no tiene alimentos vinculados: se apunta con 0 kcal.</p>)}
        </>
      )}
    </Sheet>
  )
}

/* ───────── Cambiar un apunte ───────── */
function EditLog({ log, onClose }: { log: FoodLog | null; onClose: () => void }) {
  const { byId } = useFoods()
  const [g, setG] = useState('')
  const [m, setM] = useState<Meal>('comida')
  useEffect(() => { if (log) { setG(String(log.grams)); setM(log.meal) } }, [log])
  if (!log) return null
  const grams = Number(g.replace(',', '.')) || 0
  const food = log.food_id ? byId.get(log.food_id) : undefined
  const k = log.grams > 0 ? grams / log.grams : 0
  const mac: Macros = food ? macrosDe(food, grams) : { kcal: Math.round(log.kcal * k), protein: r1(log.protein * k), carbs: r1(log.carbs * k), fat: r1(log.fat * k) }
  async function guardar() {
    if (!log || grams <= 0) return
    if (await intenta(() => api.update('food_logs', log.id, { grams, meal: m, ...mac }), 'Guardado')) onClose()
  }
  async function borrar() {
    if (!log || !(await confirmar(`¿Quitar «${log.name}»?`, { danger: true, ok: 'Quitar' }))) return
    if (await intenta(() => api.remove('food_logs', log.id), 'Quitado') !== undefined) onClose()
  }
  return (
    <Sheet open onClose={onClose} title={log.name}
      footer={<><IconButton icon={Trash2} label="Quitar" variant="danger" onClick={borrar} /><span className="grow" /><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={guardar} disabled={grams <= 0}>Guardar</Button></>}>
      <Field label="Comida"><Segmented value={m} onChange={setM} options={MEALS.map((x) => ({ value: x, label: MEAL_LABEL[x] }))} /></Field>
      <Field label="Cantidad (g)">
        <Input type="number" inputMode="decimal" value={g} onChange={(e) => setG(e.target.value)} style={{ fontSize: '1.2rem', fontWeight: 700, maxWidth: 160 }} />
        {food?.portion_g && <div className="row-wrap" style={{ marginTop: 6 }}>{[1, 2].map((x) => <button key={x} type="button" className="chip" onClick={() => setG(String(Math.round(food.portion_g! * x)))}>{x} × {(food.portion_name ?? 'ración').replace(/^1\s+/, '')}</button>)}</div>}
      </Field>
      <div className="nut-macro-grid">
        <div><b style={{ color: COLOR.kcal }}>{n0(mac.kcal)}</b><span>kcal</span></div>
        <div><b>{r1(mac.protein)}</b><span>Proteína</span></div>
        <div><b>{r1(mac.carbs)}</b><span>Hidratos</span></div>
        <div><b>{r1(mac.fat)}</b><span>Grasa</span></div>
      </div>
    </Sheet>
  )
}
