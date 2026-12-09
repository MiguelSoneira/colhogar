// /gimnasio/rutinas — rutinas por carpeta, editor, plantillas y copias.
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Play, Pencil, Copy, Trash2, ArrowUp, ArrowDown, X, LayoutTemplate, Users, Folder, Dumbbell, ClipboardList } from 'lucide-react'
import { api, useList } from '../../lib/api'
import { useSession } from '../../lib/session'
import type { Exercise, Routine, RoutineExercise } from '../../lib/types'
import { Card, Button, IconButton, Sheet, Field, Input, Textarea, Select, Empty, Loading, Badge, confirmar, intenta } from '../../ui'
import { useGym } from './ctx'
import { ExThumb, ExercisePicker } from './parts'
import { useStarter } from './start'
import { clock, kg } from './lib'

type Item = { key: string; exercise_id: string; target_sets: number; target_reps: string; target_weight: number | null; rest_seconds: number; notes: string | null }
type Draft = { id?: string; name: string; folder: string; notes: string; items: Item[] }
const REST = [30, 45, 60, 75, 90, 120, 150, 180, 240, 300]
const key = () => Math.random().toString(36).slice(2)

export default function Rutinas() {
  const s = useSession()
  const g = useGym()
  const start = useStarter()
  const [params, setParams] = useSearchParams()
  const { data: all, loading: l1 } = useList('routines', { order: [['sort', 'asc'], ['name', 'asc']] })
  const { data: rex, loading: l2 } = useList('routine_exercises', { order: [['sort', 'asc']] })
  const loading = l1 || l2
  const [draft, setDraft] = useState<Draft | null>(null)
  const [view, setView] = useState<Routine | null>(null)
  const [tpl, setTpl] = useState(false)
  const [copyFrom, setCopyFrom] = useState(false)

  const mineList = all.filter((r) => r.user_id === g.viewUid)
  const partnerId = g.mine ? s.partner?.id : s.uid
  const partnerList = all.filter((r) => r.user_id === partnerId)
  const itemsOf = (r: Routine) => rex.filter((x) => x.routine_id === r.id).sort((a, b) => a.sort - b.sort)
  const folders = useMemo(() => [...new Set(all.filter((r) => r.user_id === s.uid).map((r) => r.folder).filter(Boolean) as string[])].sort(), [all, s.uid])

  const openEdit = (r?: Routine) => setDraft(r ? {
    id: r.id, name: r.name, folder: r.folder ?? '', notes: r.notes ?? '',
    items: itemsOf(r).map((x) => ({ key: x.id, exercise_id: x.exercise_id, target_sets: x.target_sets, target_reps: x.target_reps, target_weight: x.target_weight, rest_seconds: x.rest_seconds, notes: x.notes })),
  } : { name: '', folder: '', notes: '', items: [] })

  // Enlaces: ?id= abre una rutina, ?nueva=1 crea, ?plantilla=1 abre plantillas
  useEffect(() => {
    if (loading) return
    const id = params.get('id')
    if (id) {
      const r = all.find((x) => x.id === id)
      if (r) { if (r.user_id === s.uid) openEdit(r); else setView(r) }
    } else if (params.get('nueva')) openEdit()
    else if (params.get('plantilla')) setTpl(true)
    if (id || params.get('nueva') || params.get('plantilla')) setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, params])

  const copy = (r: Routine, suffix = '') => intenta(async () => {
    const n = await api.insert('routines', { name: r.name + suffix, folder: r.folder, notes: r.notes, sort: all.filter((x) => x.user_id === s.uid).length })
    const items = itemsOf(r)
    if (items.length) await api.insertMany('routine_exercises', items.map((x) => ({ routine_id: n.id, exercise_id: x.exercise_id, sort: x.sort, target_sets: x.target_sets, target_reps: x.target_reps, target_weight: x.target_weight, rest_seconds: x.rest_seconds, notes: x.notes })))
  }, suffix ? 'Rutina duplicada' : 'Rutina copiada a las tuyas')

  const del = async (r: Routine) => {
    if (!(await confirmar(`¿Borrar «${r.name}»?`, { detail: 'Los entrenamientos ya hechos se conservan.', danger: true }))) return
    await intenta(async () => { await api.removeWhere('routine_exercises', [['routine_id', 'eq', r.id]]); await api.remove('routines', r.id) }, 'Rutina borrada')
    setDraft(null)
  }

  if (loading) return <Loading />
  const byFolder = new Map<string, Routine[]>()
  for (const r of mineList) { const k = r.folder || ''; byFolder.set(k, [...(byFolder.get(k) ?? []), r]) }
  const folderKeys = [...byFolder.keys()].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)))

  return (
    <div className="stack-lg">
      {g.mine && (
        <div className="row-wrap">
          <Button variant="primary" icon={Plus} onClick={() => openEdit()}>Nueva rutina</Button>
          <Button icon={LayoutTemplate} onClick={() => setTpl(true)}>Crear desde plantilla</Button>
          {s.partner && <Button variant="ghost" icon={Users} onClick={() => setCopyFrom(true)}>Copiar de {s.partner.display_name}</Button>}
        </div>
      )}

      {!mineList.length ? (
        <Card>
          <Empty icon={ClipboardList} title={g.mine ? 'Aún no tienes rutinas' : `${s.name(g.viewUid)} aún no tiene rutinas`} text={g.mine ? 'Una rutina es tu plan de ejercicios con series y pesos objetivo.' : undefined}
            action={g.mine ? <Button variant="primary" icon={LayoutTemplate} onClick={() => setTpl(true)}>Empezar con una plantilla</Button> : undefined} />
        </Card>
      ) : folderKeys.map((f) => (
        <section key={f || '_'} className="stack">
          <h2 className="gym-h2 row" style={{ gap: 8 }}><Folder size={18} className="muted" /> {f || 'Sin carpeta'} <span className="faint small">{byFolder.get(f)!.length}</span></h2>
          <div className="gym-routines">
            {byFolder.get(f)!.map((r) => (
              <RoutineCard key={r.id} r={r} items={itemsOf(r)} mine={g.mine}
                onOpen={() => (g.mine ? openEdit(r) : setView(r))}
                onStart={() => start(r, itemsOf(r))}
                onDup={() => copy(r, g.mine ? ' (copia)' : '')} />
            ))}
          </div>
        </section>
      ))}

      {draft && <Editor draft={draft} setDraft={setDraft} folders={folders} onDelete={draft.id ? () => del(all.find((x) => x.id === draft.id)!) : undefined} sortBase={mineList.length} />}
      {view && <ViewSheet r={view} items={itemsOf(view)} onClose={() => setView(null)} onCopy={() => { copy(view); setView(null) }} />}
      <TemplatesSheet open={tpl} onClose={() => setTpl(false)} sortBase={mineList.length} />
      <Sheet open={copyFrom} onClose={() => setCopyFrom(false)} title={`Rutinas de ${s.partner?.display_name ?? 'tu pareja'}`}>
        {!partnerList.length ? <Empty icon={Users} title="No tiene rutinas" /> : (
          <div className="list">
            {partnerList.map((r) => (
              <div key={r.id} className="list-item">
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="strong ellipsis">{r.name}</div>
                  <div className="tiny muted ellipsis">{itemsOf(r).map((x) => g.exMap.get(x.exercise_id)?.name).filter(Boolean).join(' · ') || 'Sin ejercicios'}</div>
                </div>
                <Button size="sm" icon={Copy} onClick={() => copy(r)}>Copiar</Button>
              </div>
            ))}
          </div>
        )}
      </Sheet>
    </div>
  )
}

function RoutineCard({ r, items, mine, onOpen, onStart, onDup }: { r: Routine; items: RoutineExercise[]; mine: boolean; onOpen: () => void; onStart: () => void; onDup: () => void }) {
  const g = useGym()
  const stop = (fn: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); fn() }
  return (
    <Card className="gym-routine" onClick={onOpen}>
      <div className="stack-sm" style={{ height: '100%' }}>
        <div className="between" style={{ alignItems: 'flex-start' }}>
          <b className="gym-routine-name">{r.name}</b>
          <span className="tiny faint" style={{ whiteSpace: 'nowrap' }}>{items.length} ej.</span>
        </div>
        <ul className="gym-routine-list">
          {items.slice(0, 6).map((x) => (
            <li key={x.id}><span className="num faint">{x.target_sets}×</span> <span className="ellipsis">{g.exMap.get(x.exercise_id)?.name ?? '…'}</span></li>
          ))}
          {items.length > 6 && <li className="faint">y {items.length - 6} más</li>}
          {!items.length && <li className="faint">Sin ejercicios</li>}
        </ul>
        <div className="row" style={{ marginTop: 'auto', paddingTop: 6, gap: 6 }}>
          {mine ? (
            <>
              <Button variant="primary" size="sm" icon={Play} onClick={stop(onStart)} disabled={!items.length}>Empezar</Button>
              <span className="grow" />
              <IconButton icon={Pencil} label="Editar" size="sm" onClick={stop(onOpen)} />
              <IconButton icon={Copy} label="Duplicar" size="sm" onClick={stop(onDup)} />
            </>
          ) : <Button size="sm" icon={Copy} onClick={stop(onDup)}>Copiar a mis rutinas</Button>}
        </div>
      </div>
    </Card>
  )
}

function ItemsTable({ items }: { items: RoutineExercise[] }) {
  const g = useGym()
  return (
    <div className="list">
      {items.map((x) => {
        const ex = g.exMap.get(x.exercise_id)
        return (
          <div key={x.id} className="list-item">
            <ExThumb ex={ex} size={38} />
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="strong ellipsis">{ex?.name ?? 'Ejercicio'}</div>
              <div className="tiny muted">{x.target_sets} × {x.target_reps}{x.target_weight ? ` · ${kg(x.target_weight)} kg` : ''} · descanso {clock(x.rest_seconds)}</div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function ViewSheet({ r, items, onClose, onCopy }: { r: Routine; items: RoutineExercise[]; onClose: () => void; onCopy: () => void }) {
  const s = useSession()
  return (
    <Sheet open onClose={onClose} title={r.name} footer={<Button variant="primary" icon={Copy} onClick={onCopy}>Copiar a mis rutinas</Button>}>
      <div className="row-wrap"><Badge>{s.name(r.user_id)}</Badge>{r.folder && <Badge>{r.folder}</Badge>}</div>
      {r.notes && <p className="small muted">{r.notes}</p>}
      {items.length ? <ItemsTable items={items} /> : <Empty icon={Dumbbell} title="Sin ejercicios" />}
    </Sheet>
  )
}

function Editor({ draft, setDraft, folders, onDelete, sortBase }: { draft: Draft; setDraft: (d: Draft | null) => void; folders: string[]; onDelete?: () => void; sortBase: number }) {
  const g = useGym()
  const [picker, setPicker] = useState(false)
  const [saving, setSaving] = useState(false)
  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch })
  const setItem = (i: number, patch: Partial<Item>) => set({ items: draft.items.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  const move = (i: number, d: -1 | 1) => { const l = [...draft.items]; [l[i], l[i + d]] = [l[i + d], l[i]]; set({ items: l }) }
  const add = (ids: string[]) => set({ items: [...draft.items, ...ids.map((id) => ({ key: key(), exercise_id: id, target_sets: 3, target_reps: '8-12', target_weight: null, rest_seconds: g.exMap.get(id)?.category === 'Cardio' ? 60 : 90, notes: null }))] })

  const save = async () => {
    setSaving(true)
    const ok = await intenta(async () => {
      const base = { name: draft.name.trim(), folder: draft.folder.trim() || null, notes: draft.notes.trim() || null }
      const r = draft.id ? await api.update('routines', draft.id, base) : await api.insert('routines', { ...base, sort: sortBase })
      await api.removeWhere('routine_exercises', [['routine_id', 'eq', r.id]])
      if (draft.items.length) await api.insertMany('routine_exercises', draft.items.map((x, i) => ({
        routine_id: r.id, exercise_id: x.exercise_id, sort: i, target_sets: Math.max(1, Math.round(x.target_sets) || 1), target_reps: x.target_reps.trim() || '8-12',
        target_weight: x.target_weight, rest_seconds: x.rest_seconds, notes: x.notes,
      })))
      return true
    }, 'Rutina guardada')
    setSaving(false)
    if (ok) setDraft(null)
  }

  return (
    <Sheet open wide onClose={() => setDraft(null)} title={draft.id ? 'Editar rutina' : 'Nueva rutina'} footer={
      <>
        {onDelete && <Button variant="ghost" icon={Trash2} onClick={onDelete} style={{ marginRight: 'auto' }}>Borrar</Button>}
        <Button variant="ghost" onClick={() => setDraft(null)}>Cancelar</Button>
        <Button variant="primary" onClick={save} loading={saving} disabled={!draft.name.trim()}>Guardar</Button>
      </>
    }>
      <div className="form-grid">
        <Field label="Nombre"><Input value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Torso, Pierna, Día A…" autoFocus={!draft.id} /></Field>
        <Field label="Carpeta">
          <Input value={draft.folder} onChange={(e) => set({ folder: e.target.value })} placeholder="Sin carpeta" list="gym-folders" />
          <datalist id="gym-folders">{folders.map((f) => <option key={f} value={f} />)}</datalist>
        </Field>
        <Field label="Notas" full><Textarea rows={2} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Opcional" /></Field>
      </div>

      <div className="between"><h3 className="gym-h3">Ejercicios <span className="faint">{draft.items.length}</span></h3></div>
      {!draft.items.length ? (
        <Empty icon={Dumbbell} title="Sin ejercicios" text="Añade los de esta rutina." action={<Button variant="primary" icon={Plus} onClick={() => setPicker(true)}>Añadir ejercicios</Button>} />
      ) : (
        <div className="stack-sm">
          {draft.items.map((x, i) => {
            const ex: Exercise | undefined = g.exMap.get(x.exercise_id)
            return (
              <div key={x.key} className="gym-re">
                <div className="row">
                  <span className="gym-re-n num">{i + 1}</span>
                  <ExThumb ex={ex} size={36} />
                  <b className="grow ellipsis">{ex?.name ?? 'Ejercicio'}</b>
                  <IconButton icon={ArrowUp} label="Subir" size="sm" disabled={i === 0} onClick={() => move(i, -1)} />
                  <IconButton icon={ArrowDown} label="Bajar" size="sm" disabled={i === draft.items.length - 1} onClick={() => move(i, 1)} />
                  <IconButton icon={X} label="Quitar" size="sm" onClick={() => set({ items: draft.items.filter((_, j) => j !== i) })} />
                </div>
                <div className="gym-re-fields">
                  <Field label="Series"><Input type="number" inputMode="numeric" min={1} value={x.target_sets} onChange={(e) => setItem(i, { target_sets: Number(e.target.value) })} /></Field>
                  <Field label="Reps"><Input value={x.target_reps} onChange={(e) => setItem(i, { target_reps: e.target.value })} placeholder="8-12" /></Field>
                  <Field label="Peso (kg)"><Input type="number" inputMode="decimal" step="0.5" min={0} value={x.target_weight ?? ''} onChange={(e) => setItem(i, { target_weight: e.target.value === '' ? null : Number(e.target.value) })} placeholder="—" /></Field>
                  <Field label="Descanso"><Select value={String(x.rest_seconds)} onChange={(e) => setItem(i, { rest_seconds: Number(e.target.value) })} options={REST.map((r) => ({ value: String(r), label: clock(r) }))} /></Field>
                </div>
              </div>
            )
          })}
          <Button variant="outline" icon={Plus} block onClick={() => setPicker(true)}>Añadir ejercicios</Button>
        </div>
      )}
      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={add} exclude={draft.items.map((x) => x.exercise_id)} />
    </Sheet>
  )
}

/* ───────── Plantillas ───────── */
type TplEx = [nameEn: string, sets: number, reps: string, rest: number]
const TEMPLATES: { id: string; name: string; desc: string; days: { name: string; ex: TplEx[] }[] }[] = [
  {
    id: 'fb', name: 'Full body 3 días', desc: 'Todo el cuerpo, tres días por semana',
    days: [
      { name: 'Full body A', ex: [['Squats', 3, '6-8', 150], ['Bench Press', 3, '6-8', 150], ['Bent Over Rowing', 3, '8-10', 120], ['Shoulder Press, Dumbbells', 3, '8-12', 90], ['Biceps Curls With Dumbbell', 2, '10-12', 60], ['Plank', 3, '45 s', 60]] },
      { name: 'Full body B', ex: [['Deadlifts', 3, '5', 180], ['Incline Bench Press - Dumbbell', 3, '8-10', 120], ['Pull-ups', 3, '6-10', 120], ['Lunges', 3, '10-12', 90], ['Triceps Pushdown', 2, '10-12', 60], ['Crunches', 3, '15', 60]] },
      { name: 'Full body C', ex: [['Front Squats', 3, '6-8', 150], ['Shoulder Press, Barbell', 3, '6-8', 120], ['Lat Pull Down (Straight Back)', 3, '8-12', 90], ['Hip Thrust', 3, '8-12', 90], ['Lateral Raises', 3, '12-15', 60], ['Standing Calf Raises', 3, '12-15', 60]] },
    ],
  },
  {
    id: 'tp', name: 'Torso / Pierna', desc: 'Cuatro días: dos de torso y dos de pierna',
    days: [
      { name: 'Torso', ex: [['Bench Press', 4, '6-8', 150], ['Bent Over Rowing', 4, '8-10', 120], ['Shoulder Press, Dumbbells', 3, '8-12', 90], ['Lat Pull Down (Straight Back)', 3, '10-12', 90], ['Biceps Curls With Barbell', 3, '10-12', 60], ['Triceps Pushdown', 3, '10-12', 60]] },
      { name: 'Pierna', ex: [['Squats', 4, '6-8', 180], ['Romanian Deadlift', 3, '8-10', 120], ['Leg Press', 3, '10-12', 90], ['Leg Curl', 3, '10-12', 60], ['Hip Thrust', 3, '8-12', 90], ['Standing Calf Raises', 4, '12-15', 60]] },
    ],
  },
  {
    id: 'ppl', name: 'Push / Pull / Legs', desc: 'Empuje, tirón y pierna',
    days: [
      { name: 'Push', ex: [['Bench Press', 4, '6-8', 150], ['Shoulder Press, Barbell', 3, '8-10', 120], ['Incline Bench Press - Dumbbell', 3, '8-12', 90], ['Lateral Raises', 3, '12-15', 60], ['Triceps Pushdown', 3, '10-12', 60], ['Dips', 2, 'al fallo', 90]] },
      { name: 'Pull', ex: [['Deadlifts', 3, '5', 180], ['Pull-ups', 3, '6-10', 120], ['Bent Over Rowing', 3, '8-10', 120], ['Long-Pulley (low Row)', 3, '10-12', 90], ['Hammer Curls', 3, '10-12', 60], ['Biceps Curls With Barbell', 2, '10-12', 60]] },
      { name: 'Legs', ex: [['Squats', 4, '6-8', 180], ['Romanian Deadlift', 3, '8-10', 120], ['Leg Press', 3, '10-12', 90], ['Leg Extension', 3, '12-15', 60], ['Leg Curl', 3, '12-15', 60], ['Standing Calf Raises', 4, '12-15', 60]] },
    ],
  },
]

function TemplatesSheet({ open, onClose, sortBase }: { open: boolean; onClose: () => void; sortBase: number }) {
  const g = useGym()
  const [busy, setBusy] = useState<string | null>(null)
  const byEn = useMemo(() => {
    const m = new Map<string, Exercise>()
    for (const e of g.exercises) if (e.name_en && e.source !== 'manual' && !m.has(e.name_en.toLowerCase())) m.set(e.name_en.toLowerCase(), e)
    return m
  }, [g.exercises])
  const resolve = (ex: TplEx[]) => ex.map(([n, sets, reps, rest]) => ({ e: byEn.get(n.toLowerCase()), sets, reps, rest })).filter((x) => x.e) as { e: Exercise; sets: number; reps: string; rest: number }[]

  const create = async (t: (typeof TEMPLATES)[number]) => {
    setBusy(t.id)
    await intenta(async () => {
      let i = 0
      for (const d of t.days) {
        const list = resolve(d.ex)
        const r = await api.insert('routines', { name: d.name, folder: t.name, sort: sortBase + i++ })
        if (list.length) await api.insertMany('routine_exercises', list.map((x, k) => ({ routine_id: r.id, exercise_id: x.e.id, sort: k, target_sets: x.sets, target_reps: x.reps, rest_seconds: x.rest, target_weight: null })))
      }
    }, `Creada «${t.name}»`)
    setBusy(null)
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title="Crear desde plantilla">
      {g.loadingEx ? <Loading /> : TEMPLATES.map((t) => (
        <Card key={t.id} className="gym-tpl">
          <div className="between" style={{ alignItems: 'flex-start' }}>
            <div>
              <b>{t.name}</b>
              <div className="tiny muted">{t.desc}</div>
            </div>
            <Button variant="primary" size="sm" icon={Plus} loading={busy === t.id} disabled={!!busy} onClick={() => create(t)}>Crear</Button>
          </div>
          <div className="gym-tpl-days">
            {t.days.map((d) => (
              <div key={d.name}>
                <div className="tiny strong">{d.name}</div>
                <div className="tiny muted">{resolve(d.ex).map((x) => x.e.name).join(' · ')}</div>
              </div>
            ))}
          </div>
        </Card>
      ))}
    </Sheet>
  )
}
