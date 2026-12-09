// Ficha de un entrenamiento terminado (historial) y resumen al terminar.
import { useNavigate } from 'react-router-dom'
import { Trophy, Clock, Weight, ListChecks, Flame, Trash2, RotateCcw, StickyNote } from 'lucide-react'
import type { Workout, WorkoutSet } from '../../lib/types'
import { api } from '../../lib/api'
import { fechaLarga, hora, num, cap } from '../../lib/format'
import { Sheet, Stat, Button, Badge, confirmar, intenta } from '../../ui'
import { useGym } from './ctx'
import { ExThumb } from './parts'
import { durMin, fmtDur, groupSets, kg, vol, workoutTotals, PR_LABEL, SET_SHORT, type PR, startWorkout, isWork } from './lib'

export function WorkoutStats({ w, sets }: { w: Workout; sets: WorkoutSet[] }) {
  const t = workoutTotals(sets)
  return (
    <div className="gym-stats">
      <Stat icon={Clock} label="Duración" value={fmtDur(durMin(w))} />
      <Stat icon={Weight} label="Volumen" value={vol(t.volume)} />
      <Stat icon={ListChecks} label="Series" value={t.sets} />
      <Stat icon={Flame} label="Calorías" value={w.calories != null ? `${num(w.calories)} kcal` : '—'} color="var(--accent)" />
    </div>
  )
}

export function PRList({ prs }: { prs: PR[] }) {
  const g = useGym()
  if (!prs.length) return null
  return (
    <div className="gym-prs">
      <div className="row strong"><Trophy size={17} style={{ color: 'var(--warning)' }} /> {prs.length === 1 ? '1 récord personal' : `${prs.length} récords personales`}</div>
      {prs.map((p, i) => (
        <div key={i} className="between small">
          <span className="ellipsis"><b>{g.exMap.get(p.exercise_id)?.name ?? 'Ejercicio'}</b> <span className="muted">· {PR_LABEL[p.kind]}</span></span>
          <span className="num strong">{p.kind === '1rm' ? `${kg(p.value)} kg` : p.kind === 'volumen' ? `${kg(p.weight)} × ${p.reps}` : `${kg(p.value)} kg`}</span>
        </div>
      ))}
    </div>
  )
}

export function SetsByExercise({ sets, prs = [] }: { sets: WorkoutSet[]; prs?: PR[] }) {
  const g = useGym()
  return (
    <div className="stack">
      {groupSets(sets.filter((s) => s.done)).map((grp) => {
        const ex = g.exMap.get(grp.exercise_id)
        let n = 0
        const hasPr = prs.some((p) => p.exercise_id === grp.exercise_id)
        return (
          <div key={grp.exercise_id} className="gym-detail-ex">
            <div className="row">
              <ExThumb ex={ex} size={36} />
              <div className="grow strong ellipsis">{ex?.name ?? 'Ejercicio'}</div>
              {hasPr && <Badge tone="warn"><Trophy size={12} /> Récord</Badge>}
            </div>
            <div className="gym-detail-sets">
              {grp.sets.map((s) => {
                if (s.set_type !== 'calentamiento') n++
                return (
                  <div key={s.id} className="gym-detail-set">
                    <span className={`gym-setno t-${s.set_type}`}>{SET_SHORT[s.set_type] || n}</span>
                    <span className="num">{s.weight ? `${kg(s.weight)} kg × ${s.reps ?? 0}` : s.reps ? `${s.reps} reps` : s.duration_s ? `${Math.round(s.duration_s / 60)} min` : '—'}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Ficha de un entrenamiento del historial */
export function WorkoutSheet({ w, sets, prs, onClose }: { w: Workout | null; sets: WorkoutSet[]; prs: PR[]; onClose: () => void }) {
  const g = useGym()
  const nav = useNavigate()
  if (!w) return null
  const repeat = () => intenta(async () => {
    const items = groupSets(sets.filter(isWork)).map((x) => ({ exercise_id: x.exercise_id, sets: x.sets.filter(isWork).length }))
    const n = await startWorkout({ name: w.name ?? 'Entrenamiento', routine_id: w.routine_id, items })
    nav('/gimnasio/entreno/' + n.id)
  })
  const del = async () => {
    if (!(await confirmar('¿Borrar este entrenamiento?', { detail: 'Se borran sus series y sus récords.', danger: true }))) return
    await intenta(async () => { await api.removeWhere('workout_sets', [['workout_id', 'eq', w.id]]); await api.remove('workouts', w.id) }, 'Entrenamiento borrado')
    onClose()
  }
  return (
    <Sheet open onClose={onClose} title={w.name ?? 'Entrenamiento'} footer={g.mine ? (
      <>
        <Button variant="ghost" icon={Trash2} onClick={del}>Borrar</Button>
        <Button variant="primary" icon={RotateCcw} onClick={repeat}>Repetir</Button>
      </>
    ) : undefined}>
      <div className="muted small">{cap(fechaLarga(w.started_at))} · {hora(w.started_at)}{w.ended_at ? `–${hora(w.ended_at)}` : ''}</div>
      <WorkoutStats w={w} sets={sets} />
      <PRList prs={prs} />
      {w.notes && <div className="gym-note"><StickyNote size={15} /> {w.notes}</div>}
      <SetsByExercise sets={sets} prs={prs} />
    </Sheet>
  )
}
