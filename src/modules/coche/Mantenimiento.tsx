// /coche/mantenimiento — revisiones, ITV, reparaciones y neumáticos, con su próxima cita.
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Wrench, ClipboardCheck, Hammer, Disc, Settings2, Plus, Trash2, CalendarClock, Gauge, Paperclip } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { api } from '../../lib/api'
import type { VehicleService } from '../../lib/types'
import { useSession } from '../../lib/session'
import { eur, eur0, num, fechaA, cuando, daysUntil, todayStr } from '../../lib/format'
import { Card, Button, Fab, Empty, Loading, Sheet, Field, Input, Textarea, Switch, Segmented, PersonPicker, Badge, IconTile, Attachments, confirmar, intenta } from '../../ui'
import { useCoche, useCarData, addCarExpense, Group } from './shared'
import { SERVICE_TYPES, serviceLabel, currentKm, parseNum, r2 } from './calc'

export const SERVICE_ICON: Record<string, LucideIcon> = { revision: Wrench, itv: ClipboardCheck, reparacion: Hammer, neumaticos: Disc, otro: Settings2 }

export default function Mantenimiento() {
  const { vehicle, setVehicleId } = useCoche()
  const { fuel, services, loading } = useCarData(vehicle.id)
  const [params, setParams] = useSearchParams()
  const [sheet, setSheet] = useState<VehicleService | 'new' | null>(null)
  const [filter, setFilter] = useState<'todo' | VehicleService['type']>('todo')
  const km = currentKm(vehicle, fuel.data, services.data)

  useEffect(() => {
    if (params.get('nuevo')) { setSheet('new'); params.delete('nuevo'); setParams(params, { replace: true }); return }
    const id = params.get('id')
    if (!id || loading) return
    const s = services.data.find((x) => x.id === id)
    if (s) { setSheet(s); params.delete('id'); setParams(params, { replace: true }) }
    else api.get('vehicle_services', id).then((r) => { if (r && r.vehicle_id !== vehicle.id) setVehicleId(r.vehicle_id); else { params.delete('id'); setParams(params, { replace: true }) } })
  }, [params, setParams, loading, services.data, vehicle.id, setVehicleId])

  const rows = useMemo(() => services.data.filter((s) => filter === 'todo' || s.type === filter), [services.data, filter])
  const y = todayStr().slice(0, 4)
  const yearCost = services.data.filter((s) => s.date.startsWith(y)).reduce((a, s) => a + (Number(s.cost) || 0), 0)
  const types = SERVICE_TYPES.filter((t) => services.data.some((s) => s.type === t.value))

  if (loading) return <Loading />
  return (
    <div className="stack">
      {services.data.length === 0 ? (
        <Card><Empty icon={Wrench} title="Sin mantenimiento apuntado" text="Revisiones, ITV, reparaciones, neumáticos… y cuándo toca la siguiente."
          action={<Button variant="primary" icon={Plus} onClick={() => setSheet('new')}>Añadir mantenimiento</Button>} /></Card>
      ) : (
        <>
          <div className="between">
            {types.length > 1 ? (
              <Segmented value={filter} onChange={setFilter} options={[{ value: 'todo', label: 'Todo' }, ...types]} />
            ) : <span />}
            <Button variant="primary" icon={Plus} className="hide-mobile" onClick={() => setSheet('new')}>Añadir mantenimiento</Button>
          </div>
          <Card title="Historial" icon={Wrench} action={<span className="small muted">Este año: <b className="num">{eur0(yearCost)}</b></span>}>
            <div className="list">
              {rows.map((s) => {
                const d = s.next_date ? daysUntil(s.next_date) : null
                const left = s.next_km ? s.next_km - km : null
                return (
                  <div key={s.id} className="list-item clickable" onClick={() => setSheet(s)}>
                    <IconTile icon={SERVICE_ICON[s.type] ?? Wrench} />
                    <div className="grow">
                      <div className="row-wrap" style={{ gap: 6 }}>
                        <span className="strong">{serviceLabel(s.type)}</span>
                        {s.workshop && <span className="small muted ellipsis">· {s.workshop}</span>}
                      </div>
                      <div className="tiny muted">{fechaA(s.date)}{s.km != null ? ` · ${num(s.km)} km` : ''}{s.notes ? ` · ${s.notes}` : ''}</div>
                      {(s.next_date || s.next_km) && (
                        <div className="row-wrap coche-next">
                          {s.next_date && <Badge tone={d! < 0 ? 'bad' : d! <= 15 ? 'warn' : 'info'}><CalendarClock size={12} /> Próxima {cuando(s.next_date)}</Badge>}
                          {left != null && <Badge tone={left < 0 ? 'bad' : left <= 1500 ? 'warn' : 'info'}><Gauge size={12} /> {left >= 0 ? `faltan ${num(left)} km` : `pasada ${num(-left)} km`}</Badge>}
                        </div>
                      )}
                    </div>
                    <span className="strong num">{s.cost != null ? eur(s.cost) : <span className="faint">—</span>}</span>
                  </div>
                )
              })}
              {rows.length === 0 && <p className="small muted">Nada de este tipo.</p>}
            </div>
          </Card>
          <span className="only-mobile"><Fab icon={Plus} label="Añadir mantenimiento" onClick={() => setSheet('new')} /></span>
        </>
      )}
      <ServiceSheet value={sheet} km={km} onClose={() => setSheet(null)} onSaved={setSheet} />
    </div>
  )
}

function ServiceSheet({ value, km, onClose, onSaved }: { value: VehicleService | 'new' | null; km: number; onClose: () => void; onSaved: (s: VehicleService) => void }) {
  const { vehicle } = useCoche()
  const s = useSession()
  const editing = value && value !== 'new' ? value : null
  const blank = { type: 'revision' as VehicleService['type'], date: todayStr(), km: '', cost: '', workshop: '', notes: '', next_date: '', next_km: '', expense: true, who: s.uid as string | null }
  const [f, setF] = useState(blank)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!value) return
    if (value === 'new') setF({ ...blank, km: km ? String(km) : '' })
    else setF({
      type: value.type, date: value.date, km: value.km != null ? String(value.km) : '', cost: value.cost != null ? String(value.cost).replace('.', ',') : '',
      workshop: value.workshop ?? '', notes: value.notes ?? '', next_date: value.next_date ?? '', next_km: value.next_km != null ? String(value.next_km) : '', expense: false, who: s.uid,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const K = parseNum(f.km), C = parseNum(f.cost), NK = parseNum(f.next_km)
  const nkError = NK != null && K != null && NK <= K ? 'Tiene que ser más que los km de ahora' : null
  const ndError = f.next_date && f.next_date <= f.date ? 'Tiene que ser después de la fecha' : null
  const valid = !!f.date && !nkError && !ndError

  const save = async () => {
    setBusy(true)
    const row = {
      vehicle_id: vehicle.id, type: f.type, date: f.date, km: K != null ? Math.round(K) : null, cost: C != null ? r2(C) : null,
      workshop: f.workshop.trim() || null, notes: f.notes.trim() || null, next_date: f.next_date || null, next_km: NK != null ? Math.round(NK) : null,
    }
    const saved = await intenta(async () => {
      if (editing) return api.update('vehicle_services', editing.id, row)
      const r = await api.insert('vehicle_services', row)
      if (f.expense && row.cost) await addCarExpense({ amount: row.cost, date: row.date, description: `${serviceLabel(row.type)} · ${vehicle.name}${row.workshop ? ` (${row.workshop})` : ''}`, paid_by: f.who })
      return r
    }, editing ? 'Guardado' : f.expense && row.cost ? 'Apuntado, también en gastos' : 'Apuntado')
    setBusy(false)
    if (saved) {
      api.changed('reminders') // la base crea o cambia su recordatorio
      if (editing) onClose(); else onSaved(saved) // al crear, se queda abierta para añadir la factura
    }
  }
  const remove = async () => {
    if (!editing || !(await confirmar(`¿Borrar ${serviceLabel(editing.type).toLowerCase()} del ${fechaA(editing.date)}?`, { detail: 'Si lo apuntaste en gastos, ese gasto se borra aparte en Dinero.', danger: true }))) return
    const ok = await intenta(async () => {
      await api.removeWhere('reminders', [['entity_type', 'eq', 'servicio'], ['entity_id', 'eq', editing.id]])
      await api.remove('vehicle_services', editing.id)
      return true
    }, 'Borrado')
    if (ok) onClose()
  }

  return (
    <Sheet open={!!value} onClose={onClose} title={editing ? serviceLabel(editing.type) : 'Nuevo mantenimiento'}
      footer={<>
        {editing && <Button variant="danger" icon={Trash2} onClick={remove} style={{ marginRight: 'auto' }}>Borrar</Button>}
        <Button variant="ghost" onClick={onClose}>{editing ? 'Cerrar' : 'Cancelar'}</Button>
        <Button variant="primary" onClick={save} loading={busy} disabled={!valid}>Guardar</Button>
      </>}>
      <Group label="Tipo"><Segmented value={f.type} onChange={(v) => setF({ ...f, type: v })} options={SERVICE_TYPES} /></Group>
      <div className="form-grid">
        <Field label="Fecha"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Km"><Input type="number" inputMode="numeric" min={0} value={f.km} onChange={(e) => setF({ ...f, km: e.target.value })} onFocus={(e) => e.target.select()} /></Field>
        <Field label="Coste (€)"><Input inputMode="decimal" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} placeholder="0,00" /></Field>
        <Field label="Taller"><Input value={f.workshop} onChange={(e) => setF({ ...f, workshop: e.target.value })} placeholder="Taller, concesionario…" /></Field>
        <Field label="Notas" full><Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Qué se hizo: aceite, filtros, pastillas…" /></Field>
      </div>
      <div className="coche-section">
        <h4 className="row"><CalendarClock size={16} /> La próxima vez</h4>
        <div className="form-grid">
          <Field label="Fecha" hint={ndError ? <span style={{ color: 'var(--danger)' }}>{ndError}</span> : f.next_date ? cuando(f.next_date) : undefined}>
            <Input type="date" value={f.next_date} onChange={(e) => setF({ ...f, next_date: e.target.value })} />
          </Field>
          <Field label="Km" hint={nkError ? <span style={{ color: 'var(--danger)' }}>{nkError}</span> : NK != null ? `faltan ${num(NK - km)} km` : undefined}>
            <Input type="number" inputMode="numeric" min={0} value={f.next_km} onChange={(e) => setF({ ...f, next_km: e.target.value })} placeholder={K != null ? String(Math.round(K) + 15000) : ''} />
          </Field>
        </div>
        <div className="row-wrap">
          {[{ l: '+1 año', m: 12 }, { l: '+2 años', m: 24 }].map((o) => (
            <Button key={o.l} size="sm" variant="outline" onClick={() => { const d = new Date(f.date + 'T12:00:00'); d.setMonth(d.getMonth() + o.m); setF({ ...f, next_date: d.toISOString().slice(0, 10) }) }}>{o.l}</Button>
          ))}
          {K != null && [10000, 15000, 30000].map((k) => (
            <Button key={k} size="sm" variant="outline" onClick={() => setF({ ...f, next_km: String(Math.round(K) + k) })}>+{num(k)} km</Button>
          ))}
        </div>
      </div>
      {!editing && (
        <div className="stack-sm">
          <Switch on={f.expense} onChange={(v) => setF({ ...f, expense: v })} label="Apuntar en gastos" />
          {f.expense && <Group label="Quién pagó"><PersonPicker value={f.who} onChange={(v) => setF({ ...f, who: v })} allowBoth={false} /></Group>}
        </div>
      )}
      {editing ? (
        <div className="coche-section">
          <h4 className="row"><Paperclip size={16} /> Factura y fotos</h4>
          <Attachments entityType="servicio" entityId={editing.id} allow={['archivo', 'foto']} />
        </div>
      ) : null}
    </Sheet>
  )
}
