// /gimnasio/progreso — volumen, constancia, reparto por grupo y curva de 1RM.
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart3, CalendarCheck, PieChart, TrendingUp, Scale, ChevronRight, Dumbbell, Trophy } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { useList } from '../../lib/api'
import { fecha, fechaA, toDateStr } from '../../lib/format'
import { Card, Select, Stat, Empty, Loading } from '../../ui'
import { useGym, useHist } from './ctx'
import { CATEGORIES, catColor, exerciseSessions, isWork, kg, lastWeeks, localDay, vol, weekKey, workoutTotals } from './lib'

const tip = { contentStyle: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 13 }, cursor: { fill: 'var(--surface-2)' } }
const axis = { tick: { fontSize: 11, fill: 'var(--text-3)' }, tickLine: false, axisLine: false } as const

export default function Progreso() {
  const g = useGym()
  const { h, loading } = useHist()
  const { data: metrics } = useList('body_metrics', { where: [['user_id', 'eq', g.viewUid]], order: [['date', 'desc']] }, [g.viewUid])
  const [exSel, setExSel] = useState('')
  const exMap = g.exMap

  const data = useMemo(() => {
    if (!h) return null
    const weeks = lastWeeks(12).map((d) => ({ k: toDateStr(d), d: fecha(d), volumen: 0, entrenos: 0 }))
    const idx = new Map(weeks.map((w, i) => [w.k, i]))
    for (const w of h.done) {
      const i = idx.get(weekKey(localDay(w.started_at)))
      if (i === undefined) continue
      weeks[i].entrenos++
      weeks[i].volumen += Math.round(workoutTotals(h.byWorkout.get(w.id) ?? []).volume)
    }
    const since = toDateStr(lastWeeks(4)[0])
    const perCat = new Map<string, number>()
    for (const w of h.done) {
      if (localDay(w.started_at) < since) continue
      for (const s of h.byWorkout.get(w.id) ?? []) {
        if (!isWork(s)) continue
        const c = exMap.get(s.exercise_id)?.category ?? 'Otros'
        perCat.set(c, (perCat.get(c) ?? 0) + 1)
      }
    }
    const cats = [...CATEGORIES, 'Otros'].map((c) => ({ c, series: perCat.get(c) ?? 0 })).filter((x) => x.series > 0).sort((a, b) => b.series - a.series)
    const ranked = [...h.doneExercises.entries()].sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id, n }))
    const total = h.done.reduce((a, w) => a + workoutTotals(h.byWorkout.get(w.id) ?? []).volume, 0)
    const prs = [...h.prs.values()].reduce((a, l) => a + l.length, 0)
    return { weeks, cats, ranked, total, prs }
  }, [h, exMap])

  const exId = exSel || data?.ranked[0]?.id || ''
  const curve = useMemo(() => (h && exId ? exerciseSessions(exId, h.done, h.byWorkout).map((x) => ({ d: fecha(x.w.started_at), full: fechaA(x.w.started_at), e1rm: Math.round(x.best.e1rm * 10) / 10, peso: x.best.weight })) : []), [h, exId])

  if (loading || !h || !data) return <Loading />
  if (!h.done.length) return <Card><Empty icon={BarChart3} title="Sin datos todavía" text="Termina algún entrenamiento y aquí verás tu progreso." /></Card>

  const lastW = metrics.find((m) => m.weight_kg != null)
  const avg = data.weeks.reduce((a, w) => a + w.entrenos, 0) / data.weeks.length
  const first = curve[0]?.e1rm, last = curve[curve.length - 1]?.e1rm
  const maxCat = Math.max(...data.cats.map((c) => c.series), 1)

  return (
    <div className="stack-lg">
      <div className="grid-4 gym-kpis">
        <Card className="tight"><Stat icon={Dumbbell} label="Entrenamientos" value={h.done.length} sub="en total" /></Card>
        <Card className="tight"><Stat icon={CalendarCheck} label="Media semanal" value={avg.toLocaleString('es-ES', { maximumFractionDigits: 1 })} sub="últimas 12 semanas" /></Card>
        <Card className="tight"><Stat icon={BarChart3} label="Volumen total" value={vol(data.total)} /></Card>
        <Card className="tight"><Stat icon={Trophy} label="Récords" value={data.prs} color="var(--warning)" sub="batidos" /></Card>
      </div>

      <div className="grid-2">
        <Card title="Volumen semanal" icon={BarChart3}>
          <div className="gym-chart" style={{ height: 230 }}>
            <ResponsiveContainer>
              <BarChart data={data.weeks} margin={{ top: 6, right: 4, left: -6, bottom: 0 }}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="d" {...axis} minTickGap={10} />
                <YAxis {...axis} tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
                <Tooltip {...tip} formatter={(v) => [vol(Number(v)), 'Volumen']} labelFormatter={(l) => `Semana del ${l}`} />
                <Bar dataKey="volumen" fill="var(--primary)" radius={[6, 6, 0, 0]} maxBarSize={34} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Entrenamientos por semana" icon={CalendarCheck}>
          <div className="gym-chart" style={{ height: 230 }}>
            <ResponsiveContainer>
              <BarChart data={data.weeks} margin={{ top: 6, right: 4, left: -22, bottom: 0 }}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="d" {...axis} minTickGap={10} />
                <YAxis {...axis} allowDecimals={false} />
                <Tooltip {...tip} formatter={(v) => [String(v), 'Entrenamientos']} labelFormatter={(l) => `Semana del ${l}`} />
                <Bar dataKey="entrenos" fill="var(--accent)" radius={[6, 6, 0, 0]} maxBarSize={34} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid-2">
        <Card title="Series por grupo muscular" icon={PieChart} action={<span className="tiny muted">últimas 4 semanas</span>}>
          {!data.cats.length ? <Empty icon={PieChart} title="Sin series en 4 semanas" /> : (
            <div className="stack-sm">
              {data.cats.map((c) => (
                <div key={c.c} className="gym-bar-row">
                  <span className="small strong">{c.c}</span>
                  <div className="gym-hbar"><div style={{ width: `${(c.series / maxCat) * 100}%`, background: catColor(c.c) }} /></div>
                  <span className="small num muted">{c.series}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Peso corporal" icon={Scale} action={<Link to="/salud/cuerpo" className="small strong gym-link">Ir a Salud <ChevronRight size={14} /></Link>}>
          {lastW ? (
            <div className="stack-sm">
              <Stat label={`Último registro · ${fechaA(lastW.date)}`} value={`${kg(lastW.weight_kg)} kg`} />
              <p className="tiny muted">Se usa para estimar las calorías de cada entrenamiento.</p>
            </div>
          ) : (
            <Empty icon={Scale} title="Sin peso registrado" text="Se usan 70 kg para estimar calorías." action={<Link to="/salud/cuerpo" className="btn outline sm">Apuntar peso</Link>} />
          )}
        </Card>
      </div>

      <Card title="Progresión por ejercicio" icon={TrendingUp} action={
        <div style={{ minWidth: 0, maxWidth: 280, width: '100%' }}>
          <Select value={exId} onChange={(e) => setExSel(e.target.value)} options={data.ranked.map((x) => ({ value: x.id, label: `${g.exMap.get(x.id)?.name ?? 'Ejercicio'} (${x.n})` }))} />
        </div>
      }>
        {curve.length < 2 ? <Empty icon={TrendingUp} title="Hace falta más de una sesión" /> : (
          <div className="stack-sm">
            <div className="row-wrap" style={{ gap: 18 }}>
              <Stat label="1RM estimado ahora" value={`${kg(last)} kg`} />
              <Stat label="Desde el principio" value={`${last! - first! >= 0 ? '+' : ''}${kg(last! - first!)} kg`} color={last! >= first! ? 'var(--success)' : 'var(--danger)'} />
            </div>
            <div className="gym-chart" style={{ height: 250 }}>
              <ResponsiveContainer>
                <LineChart data={curve} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="d" {...axis} minTickGap={16} />
                  <YAxis {...axis} domain={['dataMin - 5', 'dataMax + 5']} allowDecimals={false} />
                  <Tooltip {...tip} cursor={{ stroke: 'var(--border)' }} formatter={(v, n) => [`${kg(Number(v))} kg`, n === 'e1rm' ? '1RM estimado' : 'Peso máximo']} labelFormatter={(_, p) => (p?.[0]?.payload as { full?: string } | undefined)?.full ?? ''} />
                  <Line type="monotone" dataKey="e1rm" stroke="var(--primary)" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                  <Line type="monotone" dataKey="peso" stroke="var(--accent)" strokeWidth={2} strokeDasharray="5 4" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}
