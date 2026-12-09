// /gimnasio/entreno/:id — entrenamiento en vivo.
// Cada cambio se guarda al momento en workout_sets: si se cierra la app, no se pierde nada.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { Check, Plus, Trash2, ArrowUp, ArrowDown, X, Timer, Flag, Trash, Minus, SkipForward, StickyNote, ChevronLeft, RefreshCw, Dumbbell } from 'lucide-react'
import { api } from '../../lib/api'
import { useSession } from '../../lib/session'
import type { RoutineExercise, Workout, WorkoutSet } from '../../lib/types'
import { Page, Card, Button, IconButton, Textarea, Loading, Empty, Sheet, toast, confirmar, intenta } from '../../ui'
import { useGym } from './ctx'
import { ExThumb, ExercisePicker } from './parts'
import { WorkoutStats, PRList, SetsByExercise } from './Detalle'
import { clock, computePRs, groupSets, isWork, kg, listSetsOf, repsLow, SET_LABEL, SET_SHORT, SET_TYPES, type PR } from './lib'

type Prev = Map<string, WorkoutSet[]> // ejercicio → series de la última vez
const REST_OPTS = [0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300]

export default function EnVivo() {
  const { id = '' } = useParams()
  const s = useSession()
  const g = useGym()
  const nav = useNavigate()
  const [w, setW] = useState<Workout | null | undefined>(undefined)
  const [sets, setSets] = useState<WorkoutSet[]>([])
  const [prev, setPrev] = useState<Prev>(new Map())
  const [routineItems, setRoutineItems] = useState<RoutineExercise[]>([])
  const [rest, setRest] = useState<Record<string, number>>({})
  const [timer, setTimer] = useState<{ end: number; total: number } | null>(() => {
    try { const t = JSON.parse(sessionStorage.getItem('gym-rest-' + id) ?? 'null'); return t && t.end > Date.now() ? t : null } catch { return null }
  })
  const [now, setNow] = useState(Date.now())
  const [picker, setPicker] = useState(false)
  const [summary, setSummary] = useState<{ prs: PR[]; sets: WorkoutSet[]; w: Workout } | null>(null)
  const [busy, setBusy] = useState(false)
  const pending = useRef(new Map<string, { patch: Partial<WorkoutSet>; t: number }>())

  // Carga inicial
  useEffect(() => {
    let alive = true
    ;(async () => {
      const wk = await api.get('workouts', id)
      if (!alive) return
      if (!wk) { setW(null); return }
      const ss = await api.list('workout_sets', { where: [['workout_id', 'eq', id]] })
      const ri = wk.routine_id ? await api.list('routine_exercises', { where: [['routine_id', 'eq', wk.routine_id]] }) : []
      if (!alive) return
      setSets(ss); setRoutineItems(ri)
      setRest(Object.fromEntries(ri.map((r) => [r.exercise_id, r.rest_seconds])))
      setW(wk)
    })()
    return () => { alive = false }
  }, [id])

  // «Anterior»: la última vez que hice cada ejercicio
  const exIds = useMemo(() => [...new Set(sets.map((x) => x.exercise_id))].sort().join(','), [sets])
  useEffect(() => {
    if (!w) return
    let alive = true
    ;(async () => {
      const ids = exIds ? exIds.split(',') : []
      const missing = ids.filter((x) => !prev.has(x))
      if (!missing.length) return
      const mine = await api.list('workouts', { where: [['user_id', 'eq', w.user_id]], order: [['started_at', 'desc']] })
      const past = mine.filter((x) => x.ended_at && x.id !== w.id)
      const order = new Map(past.map((x, i) => [x.id, i]))
      const ps = (await api.list('workout_sets', { where: [['exercise_id', 'in', missing]] })).filter((x) => order.has(x.workout_id) && x.done)
      if (!alive) return
      const next = new Map(prev)
      for (const ex of missing) {
        const mineEx = ps.filter((x) => x.exercise_id === ex)
        const lastW = mineEx.reduce<string | null>((best, x) => (best === null || order.get(x.workout_id)! < order.get(best)! ? x.workout_id : best), null)
        next.set(ex, lastW ? mineEx.filter((x) => x.workout_id === lastW).sort((a, b) => a.set_index - b.set_index) : [])
      }
      setPrev(next)
    })()
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exIds, w?.id])

  // Reloj
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])

  // Descanso: al llegar a cero, vibra y avisa
  useEffect(() => {
    if (timer) sessionStorage.setItem('gym-rest-' + id, JSON.stringify(timer)); else sessionStorage.removeItem('gym-rest-' + id)
  }, [timer, id])
  useEffect(() => {
    if (timer && now >= timer.end) {
      setTimer(null)
      if (navigator.vibrate) navigator.vibrate([250, 120, 250])
      toast('Descanso terminado')
    }
  }, [now, timer])

  // Guardado con pequeño retardo mientras se escribe
  const flushOne = useCallback((sid: string) => {
    const p = pending.current.get(sid)
    if (!p) return Promise.resolve()
    clearTimeout(p.t)
    pending.current.delete(sid)
    return api.update('workout_sets', sid, p.patch).then(() => undefined).catch((e) => toast(e instanceof Error ? e.message : String(e), 'error'))
  }, [])
  const flushAll = useCallback(() => Promise.all([...pending.current.keys()].map(flushOne)), [flushOne])
  useEffect(() => () => { flushAll() }, [flushAll])

  const patchSet = (sid: string, patch: Partial<WorkoutSet>, immediate = false) => {
    setSets((l) => l.map((x) => (x.id === sid ? { ...x, ...patch } : x)))
    const old = pending.current.get(sid)
    if (old) clearTimeout(old.t)
    const merged = { ...(old?.patch ?? {}), ...patch }
    pending.current.set(sid, { patch: merged, t: window.setTimeout(() => flushOne(sid), 600) })
    if (immediate) flushOne(sid)
  }

  const groups = useMemo(() => groupSets(sets), [sets])

  if (w === undefined) return <Loading />
  if (w === null) return <Navigate to="/gimnasio" replace />
  if (w.user_id !== s.uid || (w.ended_at && !summary)) return <Navigate to={'/gimnasio?id=' + w.id} replace />

  const restOf = (ex: string) => rest[ex] ?? 90
  const target = (ex: string) => routineItems.find((r) => r.exercise_id === ex)

  /** Valor propuesto para una serie: la de la vez anterior, si no la de arriba, si no el objetivo de la rutina. */
  const suggest = (ex: string, list: WorkoutSet[], i: number) => {
    const same = prev.get(ex)?.[i]
    if (same) return { weight: same.weight, reps: same.reps }
    const above = list.slice(0, i).reverse().find((x) => x.weight != null || x.reps != null)
    if (above) return { weight: above.weight, reps: above.reps }
    const t = target(ex)
    return { weight: t?.target_weight ?? null, reps: repsLow(t?.target_reps) }
  }

  const toggleDone = (ex: string, list: WorkoutSet[], i: number) => {
    const x = list[i]
    if (x.done) { patchSet(x.id, { done: false }, true); return }
    const sug = suggest(ex, list, i)
    const patch: Partial<WorkoutSet> = { done: true, weight: x.weight ?? sug.weight ?? null, reps: x.reps ?? sug.reps ?? null }
    if (!patch.reps && !patch.weight) { toast('Pon el peso o las repeticiones', 'error'); return }
    patchSet(x.id, patch, true)
    const secs = restOf(ex)
    if (secs > 0) setTimer({ end: Date.now() + secs * 1000, total: secs })
  }

  const addSet = (ex: string, list: WorkoutSet[]) => intenta(async () => {
    const last = list[list.length - 1]
    const row = await api.insert('workout_sets', { workout_id: w.id, exercise_id: ex, set_index: last.set_index + 1, set_type: 'normal', done: false, weight: null, reps: null })
    setSets((l) => [...l, row])
  })
  const removeSet = (x: WorkoutSet, list: WorkoutSet[]) => intenta(async () => {
    if (list.length === 1 && !(await confirmar('¿Quitar el ejercicio?', { detail: 'Es su única serie.', danger: true, ok: 'Quitar' }))) return
    pending.current.delete(x.id)
    await api.remove('workout_sets', x.id)
    setSets((l) => l.filter((y) => y.id !== x.id))
  })
  const cycleType = (x: WorkoutSet) => patchSet(x.id, { set_type: SET_TYPES[(SET_TYPES.indexOf(x.set_type) + 1) % SET_TYPES.length] }, true)

  const addExercises = (ids: string[]) => intenta(async () => {
    let order = groups.length ? Math.max(...groups.map((x) => x.order)) + 1 : 0
    const rows: Partial<WorkoutSet>[] = []
    for (const ex of ids) {
      const n = Math.max(1, prev.get(ex)?.filter((p) => p.set_type !== 'calentamiento').length || 3)
      for (let k = 1; k <= n; k++) rows.push({ workout_id: w.id, exercise_id: ex, set_index: order * 100 + k, set_type: 'normal', done: false, weight: null, reps: null })
      order++
    }
    const added = await api.insertMany('workout_sets', rows)
    setSets((l) => [...l, ...added])
  })
  const removeExercise = async (ex: string) => {
    if (!(await confirmar('¿Quitar este ejercicio del entrenamiento?', { detail: 'Se borran sus series de hoy.', danger: true, ok: 'Quitar' }))) return
    await intenta(async () => {
      for (const x of sets.filter((y) => y.exercise_id === ex)) pending.current.delete(x.id)
      await api.removeWhere('workout_sets', [['workout_id', 'eq', w.id], ['exercise_id', 'eq', ex]])
      setSets((l) => l.filter((y) => y.exercise_id !== ex))
    })
  }
  const move = (idx: number, dir: -1 | 1) => intenta(async () => {
    const a = groups[idx], b = groups[idx + dir]
    if (!a || !b) return
    await flushAll()
    const re = (list: WorkoutSet[], ord: number) => list.map((x) => ({ ...x, set_index: ord * 100 + (x.set_index % 100) }))
    const na = re(a.sets, b.order), nb = re(b.sets, a.order)
    const upd = new Map([...na, ...nb].map((x) => [x.id, x.set_index]))
    setSets((l) => l.map((x) => (upd.has(x.id) ? { ...x, set_index: upd.get(x.id)! } : x)))
    await Promise.all([...upd].map(([sid, si]) => api.update('workout_sets', sid, { set_index: si })))
  })

  const saveW = (patch: Partial<Workout>) => { setW({ ...w, ...patch }); api.update('workouts', w.id, patch).catch((e) => toast(String(e), 'error')) }

  const discard = async () => {
    if (!(await confirmar('¿Descartar el entrenamiento?', { detail: 'Se borra todo lo apuntado hoy. No se puede deshacer.', danger: true, ok: 'Descartar' }))) return
    await intenta(async () => {
      pending.current.clear()
      await api.removeWhere('workout_sets', [['workout_id', 'eq', w.id]])
      await api.remove('workouts', w.id)
      sessionStorage.removeItem('gym-rest-' + w.id)
    }, 'Entrenamiento descartado')
    nav('/gimnasio')
  }

  const finish = async () => {
    await flushAll()
    const done = sets.filter((x) => x.done)
    if (!done.length) {
      if (await confirmar('No has marcado ninguna serie', { detail: '¿Descartas el entrenamiento?', danger: true, ok: 'Descartar' })) {
        await intenta(async () => { await api.removeWhere('workout_sets', [['workout_id', 'eq', w.id]]); await api.remove('workouts', w.id) })
        nav('/gimnasio')
      }
      return
    }
    const undone = sets.length - done.length
    if (!(await confirmar('¿Terminar el entrenamiento?', { detail: undone ? `Las ${undone} series sin marcar se quitan.` : 'Se guarda con todas sus series.', ok: 'Terminar' }))) return
    setBusy(true)
    const r = await intenta(async () => {
      if (undone) await api.removeWhere('workout_sets', [['workout_id', 'eq', w.id], ['done', 'eq', false]])
      const bm = await api.list('body_metrics', { where: [['user_id', 'eq', w.user_id]], order: [['date', 'desc']] })
      const bw = bm.find((m) => m.weight_kg != null)?.weight_kg ?? 70
      const cardio = done.some((x) => g.exMap.get(x.exercise_id)?.category === 'Cardio')
      const end = new Date()
      const hours = (end.getTime() - Date.parse(w.started_at)) / 3600000
      const calories = Math.round((cardio ? 7 : 5) * bw * hours)
      const fin = await api.update('workouts', w.id, { ended_at: end.toISOString(), calories })
      // Récords: se comparan con todo mi historial anterior
      const mine = await api.list('workouts', { where: [['user_id', 'eq', w.user_id]] })
      const all = await listSetsOf(mine.filter((x) => x.ended_at || x.id === w.id).map((x) => x.id))
      const by = new Map<string, WorkoutSet[]>()
      for (const x of all) { const l = by.get(x.workout_id) ?? []; l.push(x); by.set(x.workout_id, l) }
      const prs = computePRs(mine.map((x) => (x.id === w.id ? fin : x)), by).get(w.id) ?? []
      sessionStorage.removeItem('gym-rest-' + w.id)
      return { prs, sets: done, w: fin }
    })
    setBusy(false)
    if (r) { setTimer(null); setW(r.w); setSummary(r) }
  }

  const updateRoutine = () => intenta(async () => {
    if (!w.routine_id || !summary) return
    const work = groupSets(summary.sets)
    const existing = await api.list('routine_exercises', { where: [['routine_id', 'eq', w.routine_id]] })
    let sort = 0
    for (const grp of work) {
      const ws = grp.sets.filter(isWork)
      const maxW = Math.max(0, ...ws.map((x) => x.weight ?? 0))
      const patch = { sort: sort++, target_sets: Math.max(1, ws.length || grp.sets.length), target_weight: maxW || null }
      const ex = existing.find((x) => x.exercise_id === grp.exercise_id)
      if (ex) await api.update('routine_exercises', ex.id, patch)
      else await api.insert('routine_exercises', { routine_id: w.routine_id, exercise_id: grp.exercise_id, target_reps: '8-12', rest_seconds: restOf(grp.exercise_id), ...patch })
    }
    for (const ex of existing.filter((x) => !work.some((g2) => g2.exercise_id === x.exercise_id))) await api.update('routine_exercises', ex.id, { sort: sort++ })
  }, 'Rutina actualizada')

  const elapsed = (now - Date.parse(w.started_at)) / 1000
  const doneCount = sets.filter((x) => x.done).length
  const volNow = sets.filter(isWork).reduce((a, x) => a + (x.weight ?? 0) * (x.reps ?? 0), 0)

  return (
    <Page
      title={<input className="gym-title-in" value={w.name ?? ''} placeholder="Entrenamiento" onChange={(e) => setW({ ...w, name: e.target.value })} onBlur={(e) => saveW({ name: e.target.value.trim() || 'Entrenamiento' })} aria-label="Nombre del entrenamiento" />}
      subtitle={<span className="row" style={{ gap: 14 }}><span className="row" style={{ gap: 5 }}><Timer size={15} /> <b className="num">{clock(elapsed)}</b></span><span>{kg(volNow)} kg</span><span>{doneCount} series</span></span>}
      actions={<>
        <IconButton icon={ChevronLeft} label="Volver al gimnasio (sigue en curso)" onClick={() => nav('/gimnasio')} />
        <Button variant="ghost" icon={Trash} onClick={discard} className="hide-mobile">Descartar</Button>
        <Button variant="primary" icon={Flag} onClick={finish} loading={busy}>Terminar</Button>
      </>}
    >
      {!groups.length ? (
        <Card>
          <Empty icon={Dumbbell} title="Añade tu primer ejercicio" text="Busca en el catálogo y empieza a apuntar series." action={<Button variant="primary" icon={Plus} onClick={() => setPicker(true)}>Añadir ejercicio</Button>} />
        </Card>
      ) : groups.map((grp, gi) => {
        const ex = g.exMap.get(grp.exercise_id)
        const t = target(grp.exercise_id)
        let n = 0
        return (
          <Card key={grp.exercise_id} className="gym-ex-card">
            <div className="gym-ex-head">
              <ExThumb ex={ex} size={42} />
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="strong ellipsis gym-ex-name">{ex?.name ?? 'Ejercicio'}</div>
                <div className="tiny muted ellipsis">{[ex?.category, t ? `objetivo ${t.target_sets} × ${t.target_reps}${t.target_weight ? ` · ${kg(t.target_weight)} kg` : ''}` : null].filter(Boolean).join(' · ')}</div>
              </div>
              <div className="gym-ex-tools">
                <IconButton icon={ArrowUp} label="Subir" size="sm" disabled={gi === 0} onClick={() => move(gi, -1)} />
                <IconButton icon={ArrowDown} label="Bajar" size="sm" disabled={gi === groups.length - 1} onClick={() => move(gi, 1)} />
                <IconButton icon={X} label="Quitar ejercicio" size="sm" onClick={() => removeExercise(grp.exercise_id)} />
              </div>
            </div>
            {t?.notes && <div className="gym-note small"><StickyNote size={14} /> {t.notes}</div>}
            <label className="gym-rest-pick tiny">
              <Timer size={13} /> Descanso
              <select value={restOf(grp.exercise_id)} onChange={(e) => setRest({ ...rest, [grp.exercise_id]: Number(e.target.value) })}>
                {REST_OPTS.map((o) => <option key={o} value={o}>{o === 0 ? 'sin descanso' : clock(o)}</option>)}
              </select>
            </label>
            <div className="gym-sets">
              <div className="gym-set head"><span>Serie</span><span>Anterior</span><span>kg</span><span>Reps</span><span><Check size={14} /></span><span /></div>
              {grp.sets.map((x, i) => {
                if (x.set_type !== 'calentamiento') n++
                const p = prev.get(grp.exercise_id)?.[i]
                const sug = suggest(grp.exercise_id, grp.sets, i)
                return (
                  <div key={x.id} className={`gym-set ${x.done ? 'done' : ''}`}>
                    <button className={`gym-setno t-${x.set_type}`} onClick={() => cycleType(x)} title={`${SET_LABEL[x.set_type]} · toca para cambiar`}>{SET_SHORT[x.set_type] || n}</button>
                    <span className="gym-prev">{p ? (p.weight ? `${kg(p.weight)} × ${p.reps ?? 0}` : `${p.reps ?? '—'} reps`) : '—'}</span>
                    <input className="gym-in" type="number" inputMode="decimal" step="0.5" min={0} value={x.weight ?? ''} placeholder={sug.weight != null ? kg(sug.weight) : '0'}
                      onChange={(e) => patchSet(x.id, { weight: e.target.value === '' ? null : Number(e.target.value) })} aria-label="Peso en kg" />
                    <input className="gym-in" type="number" inputMode="numeric" min={0} value={x.reps ?? ''} placeholder={sug.reps != null ? String(sug.reps) : '0'}
                      onChange={(e) => patchSet(x.id, { reps: e.target.value === '' ? null : Math.round(Number(e.target.value)) })} aria-label="Repeticiones" />
                    <button className={`gym-tick ${x.done ? 'on' : ''}`} onClick={() => toggleDone(grp.exercise_id, grp.sets, i)} aria-label={x.done ? 'Desmarcar serie' : 'Marcar serie hecha'}><Check size={17} /></button>
                    <button className="gym-del" onClick={() => removeSet(x, grp.sets)} aria-label="Quitar serie"><Trash2 size={14} /></button>
                  </div>
                )
              })}
            </div>
            <Button variant="ghost" size="sm" block icon={Plus} onClick={() => addSet(grp.exercise_id, grp.sets)}>Añadir serie</Button>
          </Card>
        )
      })}

      {groups.length > 0 && <Button variant="outline" block size="lg" icon={Plus} onClick={() => setPicker(true)}>Añadir ejercicio</Button>}

      <Card title="Notas" icon={StickyNote}>
        <Textarea rows={2} placeholder="Cómo te has sentido, molestias, máquina ocupada…" value={w.notes ?? ''} onChange={(e) => setW({ ...w, notes: e.target.value })} onBlur={(e) => saveW({ notes: e.target.value.trim() || null })} />
      </Card>
      <Button variant="ghost" icon={Trash} onClick={discard} className="only-mobile" block>Descartar entrenamiento</Button>

      {timer && <RestTimer timer={timer} now={now} onChange={setTimer} />}

      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={addExercises} exclude={groups.map((x) => x.exercise_id)} />

      {summary && (
        <Sheet open onClose={() => nav('/gimnasio')} title="¡Entrenamiento terminado!" footer={
          <>
            {w.routine_id && <Button icon={RefreshCw} onClick={updateRoutine}>Actualizar rutina con estos valores</Button>}
            <Button variant="primary" onClick={() => nav('/gimnasio')}>Listo</Button>
          </>
        }>
          <div className="gym-finish-hero">
            <span className="gym-finish-ico"><Flag size={26} /></span>
            <b>{summary.w.name}</b>
            <span className="small muted">{summary.prs.length ? '¡Con récords personales!' : 'Buen trabajo. A descansar.'}</span>
          </div>
          <WorkoutStats w={summary.w} sets={summary.sets} />
          <PRList prs={summary.prs} />
          <SetsByExercise sets={summary.sets} prs={summary.prs} />
        </Sheet>
      )}
    </Page>
  )
}

function RestTimer({ timer, now, onChange }: { timer: { end: number; total: number }; now: number; onChange: (t: { end: number; total: number } | null) => void }) {
  const left = Math.max(0, (timer.end - now) / 1000)
  const pct = Math.min(100, (left / timer.total) * 100)
  const add = (d: number) => {
    const end = timer.end + d * 1000
    if (end <= Date.now()) onChange(null)
    else onChange({ end, total: Math.max(timer.total + d, 1) })
  }
  return (
    <div className="gym-rest" role="timer" aria-live="polite">
      <div className="gym-rest-bar" style={{ width: `${pct}%` }} />
      <div className="gym-rest-in">
        <span className="gym-rest-lbl"><Timer size={16} /> Descanso</span>
        <b className="gym-rest-clock num">{clock(Math.ceil(left))}</b>
        <div className="row" style={{ gap: 6 }}>
          <button className="gym-rest-btn" onClick={() => add(-15)} aria-label="Quitar 15 segundos"><Minus size={14} />15</button>
          <button className="gym-rest-btn" onClick={() => add(15)} aria-label="Añadir 15 segundos"><Plus size={14} />15</button>
          <button className="gym-rest-btn skip" onClick={() => onChange(null)}><SkipForward size={14} /> Saltar</button>
        </div>
      </div>
    </div>
  )
}
