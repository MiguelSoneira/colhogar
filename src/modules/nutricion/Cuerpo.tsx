// /salud/cuerpo — peso y medidas
import { useEffect, useMemo, useState } from 'react'
import { Plus, Scale, Trash2, Ruler, TrendingDown, TrendingUp, Activity, History } from 'lucide-react'
import { ComposedChart, LineChart, Line, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer, CartesianGrid } from 'recharts'
import { parseISO } from 'date-fns'
import { api, useList, useLoad } from '../../lib/api'
import { useSession } from '../../lib/session'
import { addDaysStr, cuando, todayStr, toDateStr } from '../../lib/format'
import type { BodyMetric } from '../../lib/types'
import { Card, Button, IconButton, Field, Input, Textarea, Segmented, Sheet, Stat, Empty, Loading, Badge, intenta, confirmar } from '../../ui'
import { PersonaToggle } from './comun'
import { f, kg, n1, usePersona } from './util'

type MKey = 'waist_cm' | 'chest_cm' | 'hip_cm' | 'arm_cm' | 'thigh_cm' | 'neck_cm' | 'body_fat_pct'
const MEDIDAS: { k: MKey; label: string; u: string }[] = [
  { k: 'waist_cm', label: 'Cintura', u: 'cm' }, { k: 'chest_cm', label: 'Pecho', u: 'cm' }, { k: 'hip_cm', label: 'Cadera', u: 'cm' },
  { k: 'arm_cm', label: 'Brazo', u: 'cm' }, { k: 'thigh_cm', label: 'Muslo', u: 'cm' }, { k: 'neck_cm', label: 'Cuello', u: 'cm' }, { k: 'body_fat_pct', label: 'Grasa', u: '%' },
]
const ts = (d: string) => parseISO(d).getTime()
const tip = { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12 }

function imcRango(imc: number): { label: string; tone: 'ok' | 'warn' | 'bad' | 'info' } {
  if (imc < 18.5) return { label: 'Bajo peso', tone: 'info' }
  if (imc < 25) return { label: 'Normal', tone: 'ok' }
  if (imc < 30) return { label: 'Sobrepeso', tone: 'warn' }
  return { label: 'Obesidad', tone: 'bad' }
}
/** Pendiente por mínimos cuadrados, en kg por semana */
function ritmo(p: { date: string; v: number }[]) {
  if (p.length < 2) return null
  const xs = p.map((x) => ts(x.date) / 864e5), ys = p.map((x) => x.v)
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length
  const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0)
  if (!den) return null
  return (xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / den) * 7
}
const signo = (n: number, d = 1) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })}`

export default function Cuerpo() {
  const s = useSession()
  const { uid, setUid, mia } = usePersona()
  const { data: rows, loading } = useList('body_metrics', { where: [['user_id', 'eq', uid]], order: [['date', 'asc']] }, [uid])
  const { data: perfil } = useLoad(async () => (await api.list('health_profiles', { where: [['user_id', 'eq', uid]] }))[0] ?? null, [uid], ['health_profiles'])
  const [rango, setRango] = useState<'1' | '3' | '6' | 'todo'>('3')
  const [medida, setMedida] = useState<MKey>('waist_cm')
  const [sheet, setSheet] = useState<BodyMetric | 'nuevo' | null>(null)
  const [todo, setTodo] = useState(false)

  const pesos = rows.filter((r) => r.weight_kg != null).map((r) => ({ date: r.date, v: Number(r.weight_kg) }))
  const ultimo = pesos[pesos.length - 1], primero = pesos[0]
  const r4 = ritmo(pesos.filter((p) => p.date >= addDaysStr(todayStr(), -28)))
  const altura = perfil?.height_cm
  const imc = ultimo && altura ? ultimo.v / (altura / 100) ** 2 : null
  const objetivo = perfil?.target_weight ?? null

  const serie = useMemo(() => {
    const desde = rango === 'todo' ? '' : addDaysStr(todayStr(), -Number(rango) * 30.5)
    return pesos.filter((p) => p.date >= desde).map((p) => {
      const ventana = pesos.filter((q) => q.date <= p.date && q.date > addDaysStr(p.date, -7))
      return { t: ts(p.date), date: p.date, peso: p.v, media: Math.round((ventana.reduce((a, q) => a + q.v, 0) / ventana.length) * 100) / 100 }
    })
  }, [pesos, rango])
  const dom = useMemo(() => {
    const vs = serie.map((x) => x.peso).concat(objetivo ? [objetivo] : [])
    return vs.length ? [Math.floor(Math.min(...vs) - 1), Math.ceil(Math.max(...vs) + 1)] : [0, 1]
  }, [serie, objetivo])

  const conMedidas = MEDIDAS.filter((m) => rows.some((r) => r[m.k] != null))
  useEffect(() => { if (conMedidas.length && !conMedidas.some((m) => m.k === medida)) setMedida(conMedidas[0].k) }, [conMedidas, medida])
  const serieMedida = rows.filter((r) => r[medida] != null).map((r) => ({ t: ts(r.date), date: r.date, v: Number(r[medida]) }))
  const md = MEDIDAS.find((m) => m.k === medida)!

  const historial = [...rows].reverse()
  if (loading && !rows.length) return <Loading />
  return (
    <div className="stack-lg">
      <div className="nut-toolbar">
        <PersonaToggle uid={uid} onChange={setUid} />
        {mia && <Button variant="primary" icon={Plus} onClick={() => setSheet('nuevo')}>Registrar</Button>}
      </div>

      {rows.length === 0 ? (
        <Empty icon={Scale} title={mia ? 'Aún no hay registros' : `${s.name(uid)} aún no ha apuntado nada`} text={mia ? 'Apunta tu peso y, si quieres, tus medidas.' : undefined}
          action={mia ? <Button variant="primary" icon={Plus} onClick={() => setSheet('nuevo')}>Registrar peso</Button> : undefined} />
      ) : (
        <>
          <div className="grid-4">
            <Card><Stat label="Peso" icon={Scale} value={ultimo ? kg(ultimo.v) : '—'} sub={ultimo ? cuando(ultimo.date) : undefined} /></Card>
            <Card><Stat label="Desde el inicio" icon={ultimo && primero && ultimo.v <= primero.v ? TrendingDown : TrendingUp}
              value={ultimo && primero ? `${signo(ultimo.v - primero.v)} kg` : '—'} sub={primero ? `desde el ${f(primero.date, 'd MMM yyyy')}` : undefined} /></Card>
            <Card><Stat label="Ritmo 4 semanas" icon={Activity} value={r4 != null ? `${signo(r4, 2)} kg/sem` : '—'}
              sub={perfil && perfil.goal !== 'mantener' ? `objetivo ${perfil.goal === 'perder' ? '−' : '+'}${n1(perfil.goal_rate_kg_week)} kg/sem` : r4 == null ? 'faltan registros' : 'regresión lineal'} /></Card>
            <Card>
              <Stat label="IMC" value={imc ? n1(Math.round(imc * 10) / 10) : '—'}
                sub={imc ? <Badge tone={imcRango(imc).tone}>{imcRango(imc).label}</Badge> : 'falta la altura en Objetivos'} />
            </Card>
          </div>

          <Card title="Peso" icon={Scale} action={<Segmented value={rango} onChange={setRango} options={[{ value: '1', label: '1 m' }, { value: '3', label: '3 m' }, { value: '6', label: '6 m' }, { value: 'todo', label: 'Todo' }]} />}>
            {serie.length === 0 ? <p className="small faint">Sin pesos en este periodo.</p> : (
              <div className="nut-chart">
                <ResponsiveContainer>
                  <ComposedChart data={serie} margin={{ top: 10, right: 12, left: -14, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={(t) => f(toDateStr(new Date(t)), 'd MMM')} tick={{ fill: 'var(--text-3)', fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
                    <YAxis domain={dom} tick={{ fill: 'var(--text-3)', fontSize: 11 }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={tip} labelFormatter={(t) => f(toDateStr(new Date(Number(t))), "EEEE d 'de' MMMM")}
                      formatter={(v, name) => [kg(Number(v), 2), name === 'media' ? 'Media 7 días' : 'Peso']} />
                    {objetivo && <ReferenceLine y={objetivo} stroke="var(--success)" strokeDasharray="5 5" label={{ value: `Objetivo ${kg(objetivo)}`, position: 'insideBottomRight', fill: 'var(--success)', fontSize: 11 }} />}
                    <Line dataKey="peso" stroke="var(--primary)" strokeOpacity={0.25} strokeWidth={1} dot={{ r: 3, fill: 'var(--primary)', strokeWidth: 0 }} activeDot={{ r: 5 }} isAnimationActive={false} />
                    <Line dataKey="media" stroke="var(--primary)" strokeWidth={3} dot={false} type="monotone" isAnimationActive={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="row-wrap tiny muted" style={{ marginTop: 6 }}>
              <span className="row" style={{ gap: 5 }}><span className="nut-pdot" style={{ background: 'var(--primary)' }} />Registros</span>
              <span className="row" style={{ gap: 5 }}><span style={{ width: 16, height: 3, borderRadius: 2, background: 'var(--primary)', display: 'inline-block' }} />Media de 7 días</span>
              {objetivo && <span className="row" style={{ gap: 5 }}><span style={{ width: 16, borderTop: '2px dashed var(--success)', display: 'inline-block' }} />Objetivo</span>}
            </div>
          </Card>

          {conMedidas.length > 0 && (
            <div className="grid-2" style={{ alignItems: 'start' }}>
              <Card title="Medidas" icon={Ruler}>
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>Medida</th><th className="r">Inicio</th><th className="r">Ahora</th><th className="r">Cambio</th></tr></thead>
                    <tbody>
                      {conMedidas.map((m) => {
                        const vals = rows.filter((r) => r[m.k] != null)
                        const a = Number(vals[0][m.k]), b = Number(vals[vals.length - 1][m.k]), d = b - a
                        return (
                          <tr key={m.k} onClick={() => setMedida(m.k)} style={{ cursor: 'pointer', background: medida === m.k ? 'var(--primary-soft)' : undefined }}>
                            <td className="strong">{m.label}</td>
                            <td className="r muted">{n1(a)} {m.u}</td>
                            <td className="r">{n1(b)} {m.u}</td>
                            <td className={`r ${d < 0 ? 'nut-diff-down' : d > 0 ? 'nut-diff-up' : ''}`}>{d === 0 ? '=' : `${signo(d)} ${m.u}`}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
              <Card title={md.label} icon={Activity}>
                <div className="nut-chart sm">
                  <ResponsiveContainer>
                    <LineChart data={serieMedida} margin={{ top: 10, right: 12, left: -14, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="var(--border)" />
                      <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={(t) => f(toDateStr(new Date(t)), 'd MMM')} tick={{ fill: 'var(--text-3)', fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
                      <YAxis domain={['dataMin - 1', 'dataMax + 1']} tick={{ fill: 'var(--text-3)', fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
                      <Tooltip contentStyle={tip} labelFormatter={(t) => f(toDateStr(new Date(Number(t))), "d 'de' MMMM")} formatter={(v) => [`${n1(Number(v))} ${md.u}`, md.label]} />
                      <Line dataKey="v" stroke="var(--accent)" strokeWidth={2.5} dot={{ r: 3.5, fill: 'var(--accent)', strokeWidth: 0 }} isAnimationActive={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          )}

          <Card title="Registros" icon={History} action={historial.length > 8 ? <Button size="sm" variant="ghost" onClick={() => setTodo(!todo)}>{todo ? 'Ver menos' : `Ver los ${historial.length}`}</Button> : undefined}>
            <div className="list">
              {(todo ? historial : historial.slice(0, 8)).map((r) => {
                const ms = MEDIDAS.filter((m) => r[m.k] != null)
                return (
                  <div key={r.id} className={`list-item ${mia ? 'clickable' : ''}`} onClick={() => mia && setSheet(r)}>
                    <div className="grow">
                      <div className="strong">{f(r.date, "EEEE d 'de' MMMM")}</div>
                      {(ms.length > 0 || r.notes) && <div className="tiny faint">{[ms.map((m) => `${m.label.toLowerCase()} ${n1(Number(r[m.k]))}${m.u === '%' ? ' %' : ''}`).join(' · '), r.notes].filter(Boolean).join(' — ')}</div>}
                    </div>
                    <span className="num strong">{r.weight_kg != null ? kg(Number(r.weight_kg)) : '—'}</span>
                  </div>
                )
              })}
            </div>
          </Card>
        </>
      )}

      <MetricSheet open={!!sheet} metric={sheet === 'nuevo' ? null : sheet} rows={rows} onClose={() => setSheet(null)} />
    </div>
  )
}

function MetricSheet({ open, metric, rows, onClose }: { open: boolean; metric: BodyMetric | null; rows: BodyMetric[]; onClose: () => void }) {
  const [date, setDate] = useState(todayStr())
  const [peso, setPeso] = useState('')
  const [m, setM] = useState<Record<MKey, string>>({ waist_cm: '', chest_cm: '', hip_cm: '', arm_cm: '', thigh_cm: '', neck_cm: '', body_fat_pct: '' })
  const [notes, setNotes] = useState('')
  useEffect(() => {
    if (!open) return
    setDate(metric?.date ?? todayStr()); setPeso(metric?.weight_kg != null ? String(metric.weight_kg) : ''); setNotes(metric?.notes ?? '')
    setM(Object.fromEntries(MEDIDAS.map((x) => [x.k, metric?.[x.k] != null ? String(metric[x.k]) : ''])) as Record<MKey, string>)
  }, [open, metric])
  const num = (x: string) => (x.trim() === '' ? null : Number(x.replace(',', '.')))
  const ultimoPeso = [...rows].reverse().find((r) => r.weight_kg != null)?.weight_kg
  const valido = num(peso) != null || MEDIDAS.some((x) => num(m[x.k]) != null)

  async function guardar() {
    const row = { date, weight_kg: num(peso), notes: notes.trim() || null, ...Object.fromEntries(MEDIDAS.map((x) => [x.k, num(m[x.k])])) }
    const mismoDia = !metric ? rows.find((r) => r.date === date) : undefined
    const ok = await intenta(() => (metric ? api.update('body_metrics', metric.id, row) : mismoDia ? api.update('body_metrics', mismoDia.id, row) : api.insert('body_metrics', row)), 'Guardado')
    if (ok) onClose()
  }
  async function borrar() {
    if (!metric || !(await confirmar('¿Borrar este registro?', { danger: true }))) return
    if (await intenta(() => api.remove('body_metrics', metric.id), 'Borrado') !== undefined) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={metric ? 'Registro' : 'Registrar'}
      footer={<>{metric && <IconButton icon={Trash2} label="Borrar" variant="danger" onClick={borrar} />}<span className="grow" /><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={guardar} disabled={!valido}>Guardar</Button></>}>
      <div className="form-grid">
        <Field label="Fecha"><Input type="date" value={date} max={todayStr()} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Peso (kg)"><Input type="number" inputMode="decimal" step="0.1" value={peso} onChange={(e) => setPeso(e.target.value)} placeholder={ultimoPeso ? String(ultimoPeso) : '70'} autoFocus={!metric} style={{ fontWeight: 700 }} /></Field>
      </div>
      {!metric && rows.some((r) => r.date === date) && <span className="tiny faint">Ya hay un registro ese día: se actualiza.</span>}
      <span className="tiny faint strong" style={{ textTransform: 'uppercase', letterSpacing: '.05em' }}>Medidas (opcional)</span>
      <div className="form-grid">
        {MEDIDAS.map((x) => (
          <Field key={x.k} label={`${x.label} (${x.u})`}><Input type="number" inputMode="decimal" step="0.1" value={m[x.k]} onChange={(e) => setM({ ...m, [x.k]: e.target.value })} /></Field>
        ))}
      </div>
      <Field label="Notas"><Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Después de vacaciones, en ayunas…" /></Field>
    </Sheet>
  )
}
