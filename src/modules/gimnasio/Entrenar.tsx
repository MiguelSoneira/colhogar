// /gimnasio — Entrenar: empezar, continuar, rutinas, semana e historial.
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Play, Timer, Dumbbell, Trophy, CalendarDays, Flame, Weight, History as HistoryIcon, ChevronRight, ListPlus, LayoutTemplate } from 'lucide-react'
import { useList } from '../../lib/api'
import { useSession } from '../../lib/session'
import { fmt, toDateStr } from '../../lib/format'
import type { Routine, RoutineExercise } from '../../lib/types'
import { Card, Button, Stat, Empty, Loading, Badge } from '../../ui'
import { useGym, useHist } from './ctx'
import { useStarter } from './start'
import { WorkoutSheet } from './Detalle'
import { durMin, fmtDur, localDay, lastWeeks, vol, weekKey, weekStreak, workoutTotals } from './lib'

export default function Entrenar() {
  const s = useSession()
  const g = useGym()
  const { h, loading } = useHist()
  const nav = useNavigate()
  const start = useStarter()
  const [params, setParams] = useSearchParams()
  const [limit, setLimit] = useState(12)
  const [tick, setTick] = useState(Date.now())
  const { data: routines } = useList('routines', { where: [['user_id', 'eq', g.viewUid]], order: [['sort', 'asc'], ['name', 'asc']] }, [g.viewUid])
  const { data: rex } = useList('routine_exercises', { order: [['sort', 'asc']] })

  useEffect(() => { const t = setInterval(() => setTick(Date.now()), 30000); return () => clearInterval(t) }, [])

  const week = useMemo(() => {
    if (!h) return null
    const days = h.done.map((w) => localDay(w.started_at))
    const wk = weekKey(new Date())
    const thisWeek = h.done.filter((w) => weekKey(localDay(w.started_at)) === wk)
    const volume = thisWeek.reduce((a, w) => a + workoutTotals(h.byWorkout.get(w.id) ?? []).volume, 0)
    return { count: thisWeek.length, streak: weekStreak(days), volume, daySet: new Set(days) }
  }, [h])

  const openId = params.get('id')
  const openW = openId && h ? h.workouts.find((w) => w.id === openId) ?? null : null
  const closeSheet = () => { params.delete('id'); setParams(params, { replace: true }) }

  if (loading || !h || !week) return <Loading />
  const current = g.mine ? h.current : null
  const itemsOf = (r: Routine) => rex.filter((x) => x.routine_id === r.id)

  return (
    <div className="gym-main">
      <div className="stack-lg" style={{ minWidth: 0 }}>
        {current && (
          <Card className="gym-live-card" onClick={() => nav('/gimnasio/entreno/' + current.id)}>
            <div className="row">
              <span className="gym-pulse"><Timer size={20} /></span>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="tiny strong gym-live-lbl">Entrenamiento en curso</div>
                <div className="strong ellipsis">{current.name ?? 'Entrenamiento'}</div>
              </div>
              <Button variant="primary" icon={Play}>Continuar entrenamiento · {fmtDur(durMin(current, tick))}</Button>
            </div>
          </Card>
        )}

        {g.mine && !current && (
          <button className="gym-start" onClick={() => start()}>
            <span className="gym-start-ico"><Play size={22} fill="currentColor" /></span>
            <span className="stack-sm" style={{ alignItems: 'flex-start', gap: 2 }}>
              <b>Empezar entrenamiento vacío</b>
              <span className="small">Añade ejercicios sobre la marcha</span>
            </span>
          </button>
        )}

        <section className="stack">
          <div className="between">
            <h2 className="gym-h2">{g.mine ? 'Mis rutinas' : `Rutinas de ${s.name(g.viewUid)}`}</h2>
            <Button variant="ghost" size="sm" onClick={() => nav('/gimnasio/rutinas')}>Ver todas <ChevronRight size={15} /></Button>
          </div>
          {!routines.length ? (
            <Card>
              <Empty icon={Dumbbell} title="Sin rutinas todavía" text={g.mine ? 'Monta la tuya o parte de una plantilla.' : undefined} action={g.mine ? (
                <div className="row-wrap" style={{ justifyContent: 'center' }}>
                  <Button variant="primary" icon={ListPlus} onClick={() => nav('/gimnasio/rutinas?nueva=1')}>Crear rutina</Button>
                  <Button icon={LayoutTemplate} onClick={() => nav('/gimnasio/rutinas?plantilla=1')}>Desde plantilla</Button>
                </div>
              ) : undefined} />
            </Card>
          ) : (
            <div className="gym-routines">
              {routines.slice(0, 6).map((r) => <RoutineMini key={r.id} r={r} items={itemsOf(r)} onStart={g.mine ? () => start(r, itemsOf(r)) : undefined} />)}
            </div>
          )}
        </section>

        <Card title="Historial" icon={HistoryIcon} className="gym-history">
          {!h.done.length ? (
            <Empty icon={HistoryIcon} title="Aún no hay entrenamientos" text={g.mine ? 'Cuando termines el primero, aparecerá aquí.' : undefined} />
          ) : (
            <div className="list">
              {h.done.slice(0, limit).map((w) => {
                const sets = h.byWorkout.get(w.id) ?? []
                const t = workoutTotals(sets)
                const prs = h.prs.get(w.id) ?? []
                return (
                  <div key={w.id} className="list-item clickable" onClick={() => setParams({ id: w.id })}>
                    <div className="gym-date">
                      <b>{fmt(w.started_at, 'd')}</b>
                      <span>{fmt(w.started_at, 'MMM')}</span>
                    </div>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="strong ellipsis">{w.name ?? 'Entrenamiento'}</div>
                      <div className="tiny muted">{fmt(w.started_at, 'EEEE')} · {fmtDur(durMin(w))} · {vol(t.volume)} · {t.sets} series</div>
                    </div>
                    {prs.length > 0 && <Badge tone="warn"><Trophy size={12} /> {prs.length}</Badge>}
                    <ChevronRight size={17} className="faint" />
                  </div>
                )
              })}
              {h.done.length > limit && <Button variant="ghost" block onClick={() => setLimit(limit + 20)}>Ver más</Button>}
            </div>
          )}
        </Card>
      </div>

      <div className="stack-lg" style={{ minWidth: 0 }}>
        <Card title="Esta semana" icon={CalendarDays}>
          <div className="stack">
            <div className="grid-3 gym-week-stats">
              <Stat icon={Dumbbell} label="Entrenos" value={week.count} />
              <Stat icon={Flame} label="Racha" value={week.streak} sub={week.streak === 1 ? 'semana' : 'semanas'} color="var(--accent)" />
              <Stat icon={Weight} label="Volumen" value={vol(week.volume)} />
            </div>
            <DotCalendar days={week.daySet} />
          </div>
        </Card>
      </div>

      <WorkoutSheet w={openW} sets={openW ? h.byWorkout.get(openW.id) ?? [] : []} prs={openW ? h.prs.get(openW.id) ?? [] : []} onClose={closeSheet} />
    </div>
  )
}

function RoutineMini({ r, items, onStart }: { r: Routine; items: RoutineExercise[]; onStart?: () => void }) {
  const g = useGym()
  const nav = useNavigate()
  const names = items.map((x) => g.exMap.get(x.exercise_id)?.name).filter(Boolean)
  const sets = items.reduce((a, x) => a + x.target_sets, 0)
  return (
    <Card className="gym-routine-mini" onClick={() => nav('/gimnasio/rutinas?id=' + r.id)}>
      <div className="stack-sm" style={{ height: '100%' }}>
        <div className="between" style={{ alignItems: 'flex-start' }}>
          <b className="ellipsis">{r.name}</b>
          {r.folder && <Badge>{r.folder}</Badge>}
        </div>
        <div className="tiny muted gym-clamp">{names.length ? names.join(' · ') : 'Sin ejercicios'}</div>
        <div className="between" style={{ marginTop: 'auto', paddingTop: 6 }}>
          <span className="tiny faint">{items.length} ejercicios · {sets} series</span>
          {onStart && <Button variant="primary" size="sm" icon={Play} onClick={(e) => { e.stopPropagation(); onStart() }} disabled={!items.length}>Empezar</Button>}
        </div>
      </div>
    </Card>
  )
}

/** Puntos de las últimas 8 semanas (lunes a domingo). */
function DotCalendar({ days }: { days: Set<string> }) {
  const weeks = lastWeeks(8)
  const today = toDateStr(new Date())
  return (
    <div className="gym-cal">
      <div className="gym-cal-row head"><span />{['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d, i) => <span key={i}>{d}</span>)}<span /></div>
      {weeks.map((w0) => {
        const ds = Array.from({ length: 7 }, (_, i) => { const d = new Date(w0); d.setDate(d.getDate() + i); return toDateStr(d) })
        const n = ds.filter((d) => days.has(d)).length
        return (
          <div key={ds[0]} className="gym-cal-row">
            <span className="gym-cal-lbl">{fmt(ds[0], 'd MMM')}</span>
            {ds.map((d) => <span key={d} className={`gym-dot ${days.has(d) ? 'on' : ''} ${d === today ? 'today' : ''} ${d > today ? 'future' : ''}`} title={d} />)}
            <span className="gym-cal-n">{n || ''}</span>
          </div>
        )
      })}
    </div>
  )
}
