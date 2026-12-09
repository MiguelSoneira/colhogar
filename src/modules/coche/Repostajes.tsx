// /coche/repostajes — lista de repostajes con el consumo de cada tramo, y alta/edición.
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Fuel, Plus, Trash2, Info } from 'lucide-react'
import { api } from '../../lib/api'
import type { FuelLog } from '../../lib/types'
import { useSession } from '../../lib/session'
import { eur, num, fecha, fechaA, todayStr } from '../../lib/format'
import { Card, Button, Fab, Empty, Loading, Sheet, Field, Input, Select, Switch, Chip, PersonPicker, Badge, Avatar, Stat, confirmar, intenta } from '../../ui'
import { useCoche, useCarData, addCarExpense, Group } from './shared'
import { tramos, avgL100, avgPrice, sortFuel, REASONS, reasonLabel, parseNum, r2, r3 } from './calc'

export default function Repostajes() {
  const { vehicle } = useCoche()
  const { fuel, loading } = useCarData(vehicle.id)
  const [params, setParams] = useSearchParams()
  const [sheet, setSheet] = useState<FuelLog | 'new' | null>(null)
  const years = useMemo(() => [...new Set(fuel.data.map((f) => f.date.slice(0, 4)))].sort().reverse(), [fuel.data])
  const [year, setYear] = useState('')
  const y = year || years[0] || ''

  useEffect(() => {
    if (params.get('nuevo')) { setSheet('new'); params.delete('nuevo'); setParams(params, { replace: true }) }
    const id = params.get('id')
    if (id && !loading) { const f = fuel.data.find((x) => x.id === id); if (f) setSheet(f); params.delete('id'); setParams(params, { replace: true }) }
  }, [params, setParams, loading, fuel.data])

  const t = useMemo(() => tramos(fuel.data), [fuel.data])
  const rows = useMemo(() => sortFuel(fuel.data).reverse().filter((f) => y === 'todo' || f.date.startsWith(y)), [fuel.data, y])
  const tot = useMemo(() => {
    const ids = new Set(rows.map((r) => r.id))
    const sub = new Map([...t].filter(([k]) => ids.has(k)))
    return { liters: rows.reduce((a, r) => a + Number(r.liters), 0), money: rows.reduce((a, r) => a + Number(r.total), 0), l100: avgL100(sub), price: avgPrice(rows) }
  }, [rows, t])

  if (loading) return <Loading />
  if (!fuel.data.length) return (
    <>
      <Card><Empty icon={Fuel} title="Sin repostajes" text="Apunta cada vez que eches gasolina y saldrá el consumo real."
        action={<Button variant="primary" icon={Plus} onClick={() => setSheet('new')}>Añadir repostaje</Button>} /></Card>
      <FuelSheet value={sheet} logs={fuel.data} onClose={() => setSheet(null)} />
    </>
  )

  return (
    <div className="stack">
      <div className="between">
        <Select aria-label="Año" value={y} onChange={(e) => setYear(e.target.value)} style={{ width: 'auto' }}
          options={[...years.map((v) => ({ value: v, label: v })), { value: 'todo', label: 'Todo' }]} />
        <Button variant="primary" icon={Plus} className="hide-mobile" onClick={() => setSheet('new')}>Añadir repostaje</Button>
      </div>

      <Card>
        <div className="coche-stats">
          <Stat label="Repostajes" value={rows.length} />
          <Stat label="Litros" value={num(tot.liters)} />
          <Stat label="Gastado" value={eur(tot.money)} />
          <Stat label="Consumo medio" value={tot.l100 != null ? `${num(tot.l100, 1)} L/100` : '—'} />
          <Stat label="€/L medio" value={tot.price != null ? num(tot.price, 3) : '—'} />
        </div>
      </Card>

      <Card className="nopad">
        <div className="table-wrap hide-mobile">
          <table className="table coche-table">
            <thead><tr>
              <th>Fecha</th><th className="r">Km</th><th className="r">Litros</th><th className="r">€/L</th><th className="r">Total</th>
              <th className="r">Consumo</th><th>Depósito</th><th>Gasolinera</th><th>Motivo</th><th>Quién</th>
            </tr></thead>
            <tbody>
              {rows.map((f) => {
                const tr = t.get(f.id)
                return (
                  <tr key={f.id} className="clickable" onClick={() => setSheet(f)}>
                    <td className="strong">{fechaA(f.date)}</td>
                    <td className="r">{num(f.km)}</td>
                    <td className="r">{num(Number(f.liters), 2)}</td>
                    <td className="r">{f.price_per_liter != null ? num(Number(f.price_per_liter), 3) : '—'}</td>
                    <td className="r strong">{eur(f.total)}</td>
                    <td className="r">{tr ? <span title={`${num(tr.km)} km · ${num(tr.liters, 1)} L`}>{num(tr.l100, 1)}</span> : <span className="faint">—</span>}</td>
                    <td>{f.full_tank ? <Badge tone="ok">Lleno</Badge> : <Badge>Parcial</Badge>}</td>
                    <td className="ellipsis" style={{ maxWidth: 170 }}>{f.station ?? <span className="faint">—</span>}</td>
                    <td>{reasonLabel(f.reason) ?? <span className="faint">—</span>}</td>
                    <td><Avatar id={f.filled_by} size={26} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="list only-mobile coche-mlist">
          {rows.map((f) => {
            const tr = t.get(f.id)
            return (
              <div key={f.id} className="list-item clickable" onClick={() => setSheet(f)}>
                <Avatar id={f.filled_by} size={32} />
                <div className="grow">
                  <div className="strong">{num(Number(f.liters), 1)} L <span className="muted small">· {f.price_per_liter != null ? `${num(Number(f.price_per_liter), 3)} €/L` : ''}</span></div>
                  <div className="tiny muted ellipsis">{fecha(f.date)} · {num(f.km)} km{f.station ? ` · ${f.station}` : ''}</div>
                </div>
                <div className="coche-mright">
                  <span className="strong num">{eur(f.total)}</span>
                  {tr ? <span className="tiny muted num">{num(tr.l100, 1)} L/100</span> : !f.full_tank ? <span className="tiny faint">parcial</span> : null}
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      <span className="only-mobile"><Fab icon={Plus} label="Añadir repostaje" onClick={() => setSheet('new')} /></span>
      <FuelSheet value={sheet} logs={fuel.data} onClose={() => setSheet(null)} />
    </div>
  )
}

function FuelSheet({ value, logs, onClose }: { value: FuelLog | 'new' | null; logs: FuelLog[]; onClose: () => void }) {
  const { vehicle } = useCoche()
  const s = useSession()
  const editing = value && value !== 'new' ? value : null
  const [f, setF] = useState({ date: todayStr(), km: '', liters: '', price: '', total: '', full: true, station: '', reason: 'diario' as string | null, who: s.uid as string | null, expense: true })
  const [last, setLast] = useState<'price' | 'total'>('price')
  const [busy, setBusy] = useState(false)

  const others = useMemo(() => logs.filter((l) => l.id !== editing?.id), [logs, editing])
  const stations = useMemo(() => [...new Set(logs.map((l) => l.station).filter(Boolean) as string[])].sort(), [logs])
  const lastLog = useMemo(() => sortFuel(others).pop(), [others])

  useEffect(() => {
    if (!value) return
    if (value === 'new') {
      setF({ date: todayStr(), km: lastLog ? String(lastLog.km) : String(vehicle.initial_km || ''), liters: '', price: lastLog?.price_per_liter != null ? String(lastLog.price_per_liter).replace('.', ',') : '', total: '', full: true, station: lastLog?.station ?? '', reason: 'diario', who: s.uid, expense: true })
    } else {
      setF({ date: value.date, km: String(value.km), liters: String(value.liters).replace('.', ','), price: value.price_per_liter != null ? String(value.price_per_liter).replace('.', ',') : '', total: String(value.total).replace('.', ','), full: value.full_tank, station: value.station ?? '', reason: value.reason, who: value.filled_by, expense: false })
    }
    setLast('price')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const L = parseNum(f.liters), P = parseNum(f.price), T = parseNum(f.total), K = parseNum(f.km)
  // litros × €/L = total; o, si escribes el total, sale el €/L
  const setLiters = (v: string) => {
    const l = parseNum(v)
    if (last === 'price' && l && P) setF({ ...f, liters: v, total: fmt2(r2(l * P)) })
    else if (last === 'total' && l && T) setF({ ...f, liters: v, price: fmt3(r3(T / l)) })
    else setF({ ...f, liters: v })
  }
  const setPrice = (v: string) => { setLast('price'); const p = parseNum(v); setF({ ...f, price: v, total: p && L ? fmt2(r2(L * p)) : f.total }) }
  const setTotal = (v: string) => { setLast('total'); const t = parseNum(v); setF({ ...f, total: v, price: t && L ? fmt3(r3(t / L)) : f.price }) }

  // km: no menos que el repostaje anterior ni más que el siguiente
  const prev = others.filter((o) => o.date <= f.date).sort((a, b) => b.km - a.km)[0]
  const next = others.filter((o) => o.date > f.date).sort((a, b) => a.km - b.km)[0]
  let kmError: string | null = null
  if (K != null && prev && K < prev.km) kmError = `El repostaje anterior (${fecha(prev.date)}) ya tenía ${num(prev.km)} km`
  else if (K != null && next && K > next.km) kmError = `El siguiente repostaje (${fecha(next.date)}) tiene ${num(next.km)} km`
  else if (K != null && K < Number(vehicle.initial_km || 0)) kmError = `El coche empezó con ${num(vehicle.initial_km)} km`
  const recorridos = K != null && prev && K >= prev.km ? K - prev.km : null
  const valid = !!f.date && K != null && !kmError && !!L && L > 0 && !!T && T > 0

  const save = async () => {
    if (!valid) return
    setBusy(true)
    const row = {
      vehicle_id: vehicle.id, date: f.date, km: Math.round(K!), liters: r2(L!), price_per_liter: P ? r3(P) : r3(T! / L!), total: r2(T!),
      full_tank: f.full, station: f.station.trim() || null, reason: f.reason, filled_by: f.who,
    }
    const ok = await intenta(async () => {
      if (editing) await api.update('fuel_logs', editing.id, row)
      else {
        await api.insert('fuel_logs', row)
        if (f.expense) await addCarExpense({ amount: row.total, date: row.date, description: `Combustible · ${vehicle.name}${row.station ? ` (${row.station})` : ''}`, paid_by: f.who })
      }
      return true
    }, editing ? 'Repostaje guardado' : f.expense ? 'Repostaje y gasto apuntados' : 'Repostaje apuntado')
    setBusy(false)
    if (ok) onClose()
  }
  const remove = async () => {
    if (!editing || !(await confirmar('¿Borrar este repostaje?', { detail: 'Si lo apuntaste en gastos, ese gasto se borra aparte en Dinero.', danger: true }))) return
    if (await intenta(async () => { await api.remove('fuel_logs', editing.id); return true }, 'Repostaje borrado')) onClose()
  }

  return (
    <Sheet open={!!value} onClose={onClose} title={editing ? 'Editar repostaje' : 'Nuevo repostaje'}
      footer={<>
        {editing && <Button variant="danger" icon={Trash2} onClick={remove} style={{ marginRight: 'auto' }}>Borrar</Button>}
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button variant="primary" onClick={save} loading={busy} disabled={!valid}>Guardar</Button>
      </>}>
      {editing && (
        <div className="coche-note"><Info size={16} /><span>Si lo apuntaste en gastos, el gasto se cambia aparte en <Link to="/dinero">Dinero</Link>.</span></div>
      )}
      <div className="form-grid">
        <Field label="Fecha"><Input type="date" value={f.date} max={todayStr()} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Km del coche" hint={kmError ? <span style={{ color: 'var(--danger)' }}>{kmError}</span> : recorridos != null ? `${num(recorridos)} km desde el anterior` : prev ? `Anterior: ${num(prev.km)} km` : undefined}>
          <Input type="number" inputMode="numeric" min={0} value={f.km} onChange={(e) => setF({ ...f, km: e.target.value })} onFocus={(e) => e.target.select()} />
        </Field>
        <Field label="Litros"><Input inputMode="decimal" value={f.liters} onChange={(e) => setLiters(e.target.value)} placeholder="42,5" autoFocus={!editing} /></Field>
        <Field label="Precio del litro (€)"><Input inputMode="decimal" value={f.price} onChange={(e) => setPrice(e.target.value)} placeholder="1,659" /></Field>
        <Field label="Total (€)" full hint={last === 'total' && L && T ? 'El precio del litro sale del total' : undefined}>
          <Input inputMode="decimal" value={f.total} onChange={(e) => setTotal(e.target.value)} placeholder="0,00" className="input coche-total" />
        </Field>
        <Group><Switch on={f.full} onChange={(v) => setF({ ...f, full: v })} label="Depósito lleno" /></Group>
        <Field label="Gasolinera" full>
          <Input list="coche-stations" value={f.station} onChange={(e) => setF({ ...f, station: e.target.value })} placeholder="Repsol, Ballenoil…" />
          <datalist id="coche-stations">{stations.map((st) => <option key={st} value={st} />)}</datalist>
        </Field>
        <Group label="Motivo">
          <div className="row-wrap">{REASONS.map((r) => <Chip key={r.value} on={f.reason === r.value} onClick={() => setF({ ...f, reason: f.reason === r.value ? null : r.value })}>{r.label}</Chip>)}</div>
        </Group>
        <Group label="Quién repostó"><PersonPicker value={f.who} onChange={(v) => setF({ ...f, who: v })} allowBoth={false} /></Group>
        {!editing && <Group><Switch on={f.expense} onChange={(v) => setF({ ...f, expense: v })} label="Apuntar en gastos" /></Group>}
      </div>
    </Sheet>
  )
}

const fmt2 = (x: number) => x.toFixed(2).replace('.', ',')
const fmt3 = (x: number) => x.toFixed(3).replace('.', ',')
