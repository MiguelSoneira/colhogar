// /gimnasio/ejercicios — catálogo con filtros, ficha con mi historial y ejercicios propios.
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, Plus, Trophy, Image as ImageIcon, Check, Pencil, Trash2, Dumbbell, TrendingUp } from 'lucide-react'
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts'
import { api } from '../../lib/api'
import { useSession } from '../../lib/session'
import { fecha, fechaA } from '../../lib/format'
import type { Exercise } from '../../lib/types'
import { Card, Button, Input, Select, Chip, Switch, Sheet, Field, Textarea, Badge, Stat, Empty, Loading, confirmar, intenta } from '../../ui'
import { useGym, useHist } from './ctx'
import { ExThumb, matchText } from './parts'
import { CATEGORIES, allTimeBests, catColor, exerciseSessions, kg, stripHtml, SET_SHORT } from './lib'

export default function Ejercicios() {
  const g = useGym()
  const { h } = useHist()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string | null>(null)
  const [muscle, setMuscle] = useState('')
  const [equip, setEquip] = useState('')
  const [onlyImg, setOnlyImg] = useState(false)
  const [onlyDone, setOnlyDone] = useState(false)
  const [limit, setLimit] = useState(60)
  const [edit, setEdit] = useState<Partial<Exercise> | null>(null)

  const muscles = useMemo(() => [...new Set(g.exercises.flatMap((e) => e.muscles))].sort((a, b) => a.localeCompare(b, 'es')), [g.exercises])
  const equipment = useMemo(() => [...new Set(g.exercises.flatMap((e) => e.equipment))].sort((a, b) => a.localeCompare(b, 'es')), [g.exercises])
  const done = useMemo(() => h?.doneExercises ?? new Map<string, number>(), [h])

  const list = useMemo(() => g.exercises.filter((e) =>
    (!cat || e.category === cat) && (!muscle || e.muscles.includes(muscle) || e.muscles_secondary.includes(muscle)) && (!equip || e.equipment.includes(equip)) &&
    (!onlyImg || !!e.image_url) && (!onlyDone || done.has(e.id)) && matchText(e, q),
  ), [g.exercises, cat, muscle, equip, onlyImg, onlyDone, done, q])

  const reset = () => setLimit(60)
  const openId = params.get('id')
  const open = openId ? g.exMap.get(openId) : undefined

  if (g.loadingEx) return <Loading />
  return (
    <div className="stack">
      <div className="gym-filters">
        <div className="row">
          <div className="grow"><Input icon={Search} placeholder="Buscar ejercicio (castellano o inglés)" value={q} onChange={(e) => { setQ(e.target.value); reset() }} /></div>
          {g.mine && <Button variant="primary" icon={Plus} onClick={() => setEdit({ name: '', category: 'Pecho', muscles: [], muscles_secondary: [], equipment: [], description: '' })}><span className="hide-mobile">Crear ejercicio</span></Button>}
        </div>
        <div className="gym-chips">
          <Chip on={!cat} onClick={() => { setCat(null); reset() }}>Todos</Chip>
          {CATEGORIES.map((c) => <Chip key={c} on={cat === c} color={catColor(c)} onClick={() => { setCat(cat === c ? null : c); reset() }}>{c}</Chip>)}
        </div>
        <div className="gym-filter-row">
          <Select value={muscle} onChange={(e) => { setMuscle(e.target.value); reset() }} placeholder="Todos los músculos" options={muscles.map((m) => ({ value: m, label: m }))} />
          <Select value={equip} onChange={(e) => { setEquip(e.target.value); reset() }} placeholder="Todo el equipamiento" options={equipment.map((m) => ({ value: m, label: m }))} />
          <Switch on={onlyImg} onChange={(v) => { setOnlyImg(v); reset() }} label="Solo con imagen" />
          <Switch on={onlyDone} onChange={(v) => { setOnlyDone(v); reset() }} label={g.mine ? 'Los que he hecho' : 'Los que ha hecho'} />
        </div>
      </div>

      <Card className="nopad gym-cat-card">
        <div className="gym-cat-count tiny muted">{list.length === 1 ? '1 ejercicio' : `${list.length.toLocaleString('es-ES')} ejercicios`}</div>
        {!list.length ? (
          <Empty icon={Search} title="Ningún ejercicio con esos filtros" action={<Button onClick={() => { setQ(''); setCat(null); setMuscle(''); setEquip(''); setOnlyImg(false); setOnlyDone(false) }}>Quitar filtros</Button>} />
        ) : (
          <div className="list">
            {list.slice(0, limit).map((e) => {
              const n = done.get(e.id)
              return (
                <div key={e.id} className="list-item clickable gym-cat-item" onClick={() => setParams({ id: e.id })}>
                  <ExThumb ex={e} size={48} />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="strong ellipsis">{e.name}</div>
                    <div className="tiny muted ellipsis">{[e.category, ...e.muscles].filter(Boolean).join(' · ') || '—'}</div>
                  </div>
                  {e.source === 'manual' && <Badge tone="info">Propio</Badge>}
                  {n ? <Badge tone="primary"><Check size={12} /> {n}</Badge> : null}
                </div>
              )
            })}
            {list.length > limit && <div style={{ padding: 10 }}><Button variant="ghost" block onClick={() => setLimit(limit + 60)}>Ver más ({(list.length - limit).toLocaleString('es-ES')})</Button></div>}
          </div>
        )}
      </Card>

      {open && <ExerciseSheet ex={open} onClose={() => { params.delete('id'); setParams(params, { replace: true }) }} onEdit={() => setEdit(open)} />}
      {edit && <ExerciseForm ex={edit} muscles={muscles} equipment={equipment} onClose={() => setEdit(null)} onSaved={(id) => { setEdit(null); setParams({ id }) }} />}
    </div>
  )
}

/** Ficha del ejercicio con el historial de quien se está viendo */
export function ExerciseSheet({ ex, onClose, onEdit }: { ex: Exercise; onClose: () => void; onEdit?: () => void }) {
  const g = useGym()
  const s = useSession()
  const { h } = useHist()
  const sessions = useMemo(() => (h ? exerciseSessions(ex.id, h.done, h.byWorkout) : []), [h, ex.id])
  const bests = allTimeBests(sessions.flatMap((x) => x.sets))
  const chart = sessions.map((x) => ({ d: fecha(x.w.started_at), e1rm: Math.round(x.best.e1rm * 10) / 10, peso: x.best.weight }))
  const own = ex.source === 'manual' && !!ex.household_id
  const desc = stripHtml(ex.description)
  const del = async () => {
    if (!(await confirmar(`¿Borrar «${ex.name}»?`, { detail: 'Si está en rutinas o entrenamientos, ahí quedará sin nombre.', danger: true }))) return
    if (await intenta(() => api.remove('exercises', ex.id), 'Ejercicio borrado') !== undefined) onClose()
  }
  return (
    <Sheet open wide onClose={onClose} title={ex.name} footer={own && g.mine ? (
      <>
        <Button variant="ghost" icon={Trash2} onClick={del}>Borrar</Button>
        <Button icon={Pencil} onClick={onEdit}>Editar</Button>
      </>
    ) : undefined}>
      {ex.image_url && <div className="gym-hero-img"><img src={ex.image_url} alt={ex.name} /></div>}
      <div className="row-wrap">
        {ex.category && <Badge color={catColor(ex.category)}>{ex.category}</Badge>}
        {ex.name_en && ex.name_en !== ex.name && <span className="small muted">{ex.name_en}</span>}
      </div>
      {desc && <p className="small gym-desc">{desc}</p>}
      <div className="gym-facts">
        {ex.muscles.length > 0 && <div><span className="tiny muted">Principales</span><div className="row-wrap">{ex.muscles.map((m) => <Badge key={m} tone="primary">{m}</Badge>)}</div></div>}
        {ex.muscles_secondary.length > 0 && <div><span className="tiny muted">Secundarios</span><div className="row-wrap">{ex.muscles_secondary.map((m) => <Badge key={m}>{m}</Badge>)}</div></div>}
        {ex.equipment.length > 0 && <div><span className="tiny muted">Equipamiento</span><div className="row-wrap">{ex.equipment.map((m) => <Badge key={m}>{m}</Badge>)}</div></div>}
      </div>

      <h3 className="gym-h3 row" style={{ gap: 8 }}><TrendingUp size={18} /> {g.mine ? 'Mi historial' : `Historial de ${s.name(g.viewUid)}`}</h3>
      {!sessions.length ? (
        <Empty icon={Dumbbell} title="Aún sin series" text={g.mine ? 'Cuando lo hagas en un entrenamiento, verás aquí tus marcas.' : undefined} />
      ) : (
        <>
          <div className="gym-stats three">
            <Stat icon={Trophy} label="Peso máximo" value={`${kg(bests.weight)} kg`} color="var(--warning)" />
            <Stat icon={TrendingUp} label="1RM estimado" value={`${kg(bests.e1rm)} kg`} />
            <Stat icon={Dumbbell} label="Mejor serie" value={bests.vSet ? `${kg(bests.vSet.weight)} × ${bests.vSet.reps}` : '—'} />
          </div>
          {chart.length > 1 && (
            <div className="gym-chart" style={{ height: 210 }}>
              <ResponsiveContainer>
                <LineChart data={chart} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="d" tick={{ fontSize: 11, fill: 'var(--text-3)' }} tickLine={false} axisLine={false} minTickGap={16} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-3)' }} tickLine={false} axisLine={false} domain={['dataMin - 5', 'dataMax + 5']} allowDecimals={false} />
                  <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12 }} formatter={(v) => `${kg(Number(v))} kg`} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="e1rm" name="1RM estimado" stroke="var(--primary)" strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="peso" name="Peso máximo" stroke="var(--accent)" strokeWidth={2} dot={{ r: 2.5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="stack-sm">
            <span className="tiny muted">Últimas sesiones</span>
            {[...sessions].reverse().slice(0, 5).map((x) => {
              let n = 0
              return (
                <div key={x.w.id} className="gym-last">
                  <span className="small strong">{fechaA(x.w.started_at)}</span>
                  <div className="row-wrap" style={{ gap: 6 }}>
                    {x.sets.filter((y) => y.done).map((y) => {
                      if (y.set_type !== 'calentamiento') n++
                      return <span key={y.id} className={`gym-pill t-${y.set_type}`}><b>{SET_SHORT[y.set_type] || n}</b> {y.weight ? `${kg(y.weight)}×${y.reps ?? 0}` : `${y.reps ?? 0} reps`}</span>
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
      {ex.license && <p className="tiny faint gym-license">Fuente: wger.de · {ex.license}</p>}
    </Sheet>
  )
}

function ExerciseForm({ ex, muscles, equipment, onClose, onSaved }: { ex: Partial<Exercise>; muscles: string[]; equipment: string[]; onClose: () => void; onSaved: (id: string) => void }) {
  const [f, setF] = useState({ name: ex.name ?? '', category: ex.category ?? 'Pecho', muscles: ex.muscles ?? [], muscles_secondary: ex.muscles_secondary ?? [], equipment: ex.equipment ?? [], description: ex.description ?? '', image_url: ex.image_url ?? '' })
  const [saving, setSaving] = useState(false)
  const toggle = (k: 'muscles' | 'muscles_secondary' | 'equipment', v: string) => setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] })
  const save = async () => {
    setSaving(true)
    const row = { name: f.name.trim(), category: f.category, muscles: f.muscles, muscles_secondary: f.muscles_secondary, equipment: f.equipment, description: f.description.trim() || null, image_url: f.image_url.trim() || null }
    const r = await intenta(() => (ex.id ? api.update('exercises', ex.id, row) : api.insert('exercises', { ...row, source: 'manual', name_en: null, wger_id: null, license: null })), 'Ejercicio guardado')
    setSaving(false)
    if (r) onSaved(r.id)
  }
  return (
    <Sheet open onClose={onClose} title={ex.id ? 'Editar ejercicio' : 'Nuevo ejercicio'} footer={
      <>
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button variant="primary" onClick={save} loading={saving} disabled={!f.name.trim()}>Guardar</Button>
      </>
    }>
      <Field label="Nombre"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Press en máquina del gimnasio" autoFocus /></Field>
      <Field label="Grupo">
        <div className="gym-chips">{CATEGORIES.map((c) => <Chip key={c} on={f.category === c} color={catColor(c)} onClick={() => setF({ ...f, category: c })}>{c}</Chip>)}</div>
      </Field>
      <Field label="Músculos principales"><div className="row-wrap">{muscles.map((m) => <Chip key={m} on={f.muscles.includes(m)} onClick={() => toggle('muscles', m)}>{m}</Chip>)}</div></Field>
      <Field label="Músculos secundarios"><div className="row-wrap">{muscles.map((m) => <Chip key={m} on={f.muscles_secondary.includes(m)} onClick={() => toggle('muscles_secondary', m)}>{m}</Chip>)}</div></Field>
      <Field label="Equipamiento"><div className="row-wrap">{equipment.map((m) => <Chip key={m} on={f.equipment.includes(m)} onClick={() => toggle('equipment', m)}>{m}</Chip>)}</div></Field>
      <Field label="Descripción"><Textarea rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Opcional" /></Field>
      <Field label="Imagen (enlace)" hint="Opcional"><Input icon={ImageIcon} value={f.image_url} onChange={(e) => setF({ ...f, image_url: e.target.value })} placeholder="https://…" /></Field>
    </Sheet>
  )
}
