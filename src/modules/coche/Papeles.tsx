// /coche/papeles — seguro, ITV, impuesto de circulación y garantía, con su vencimiento.
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Shield, ClipboardCheck, Landmark, BadgeCheck, Plus, Trash2, RefreshCw, Paperclip, FileText } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { api } from '../../lib/api'
import type { VehiclePolicy } from '../../lib/types'
import { eur, fechaA, daysUntil, cuando, addDaysStr, todayStr } from '../../lib/format'
import { Card, Button, Fab, Empty, Loading, Sheet, Field, Input, Textarea, Segmented, Badge, IconTile, Attachments, confirmar, intenta } from '../../ui'
import { useCoche, useCarData, Group } from './shared'
import { POLICY_TYPES, policyLabel, plusYear, parseNum, r2, toneColor, type Tone } from './calc'

const ICON: Record<string, LucideIcon> = { seguro: Shield, itv: ClipboardCheck, impuesto: Landmark, garantia: BadgeCheck }

function tone(p: VehiclePolicy): Tone {
  const d = daysUntil(p.end_date)
  return d < 0 ? 'bad' : d <= p.remind_days_before ? 'warn' : d > 60 ? 'ok' : 'info'
}

export default function Papeles() {
  const { vehicle, setVehicleId } = useCoche()
  const { policies, loading } = useCarData(vehicle.id)
  const [params, setParams] = useSearchParams()
  const [sheet, setSheet] = useState<VehiclePolicy | Partial<VehiclePolicy> | null>(null)

  useEffect(() => {
    if (params.get('nuevo')) { setSheet({}); params.delete('nuevo'); setParams(params, { replace: true }); return }
    const id = params.get('id')
    if (!id || loading) return
    const p = policies.data.find((x) => x.id === id)
    if (p) { setSheet(p); params.delete('id'); setParams(params, { replace: true }) }
    else api.get('vehicle_policies', id).then((r) => { if (r && r.vehicle_id !== vehicle.id) setVehicleId(r.vehicle_id); else { params.delete('id'); setParams(params, { replace: true }) } })
  }, [params, setParams, loading, policies.data, vehicle.id, setVehicleId])

  // el vigente de cada tipo (el que vence más tarde) y el resto como historial
  const { current, history } = useMemo(() => {
    const cur = new Map<string, VehiclePolicy>()
    for (const p of policies.data) { const c = cur.get(p.type); if (!c || p.end_date > c.end_date) cur.set(p.type, p) }
    const order = POLICY_TYPES.map((t) => t.value)
    const current = [...cur.values()].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type))
    const ids = new Set(current.map((p) => p.id))
    return { current, history: policies.data.filter((p) => !ids.has(p.id)).sort((a, b) => b.end_date.localeCompare(a.end_date)) }
  }, [policies.data])

  const renew = async (p: VehiclePolicy) => {
    const row = {
      vehicle_id: p.vehicle_id, type: p.type, provider: p.provider, policy_number: p.policy_number,
      start_date: p.start_date ? plusYear(p.start_date) : p.end_date, end_date: plusYear(p.end_date),
      cost: p.cost, remind_days_before: p.remind_days_before, notes: p.notes,
    }
    const r = await intenta(() => api.insert('vehicle_policies', row), `${policyLabel(p.type)} renovado hasta el ${fechaA(row.end_date)}`)
    if (r) { api.changed('reminders'); setSheet(r) }
  }

  if (loading) return <Loading />
  if (!policies.data.length) return (
    <>
      <Card><Empty icon={FileText} title="Sin papeles" text="Seguro, ITV, impuesto… y te avisamos antes de que caduquen."
        action={<Button variant="primary" icon={Plus} onClick={() => setSheet({})}>Añadir papel</Button>} /></Card>
      <PolicySheet value={sheet} onClose={() => setSheet(null)} onSaved={setSheet} />
    </>
  )

  return (
    <div className="stack">
      <div className="between">
        <span className="small muted">{current.length} {current.length === 1 ? 'papel vigente' : 'papeles vigentes'}</span>
        <Button variant="primary" icon={Plus} className="hide-mobile" onClick={() => setSheet({})}>Añadir papel</Button>
      </div>
      <div className="grid-2">
        {current.map((p) => {
          const d = daysUntil(p.end_date)
          const tn = tone(p)
          const Icon = ICON[p.type] ?? FileText
          return (
            <Card key={p.id} onClick={() => setSheet(p)} className="coche-policy" style={{ '--tone': toneColor(tn) } as React.CSSProperties}>
              <div className="stack">
                <div className="row">
                  <IconTile icon={Icon} color={toneColor(tn)} />
                  <div className="grow">
                    <div className="strong">{policyLabel(p.type)}</div>
                    <div className="tiny muted ellipsis">{[p.provider, p.policy_number ? `nº ${p.policy_number}` : null].filter(Boolean).join(' · ') || 'Sin compañía'}</div>
                  </div>
                  {p.cost != null && <span className="strong num">{eur(p.cost)}</span>}
                </div>
                <div className="coche-policy-due">
                  <div>
                    <div className="tiny muted">{d < 0 ? 'Venció el' : 'Vence el'}</div>
                    <div className="strong">{fechaA(p.end_date)}</div>
                  </div>
                  <Badge tone={tn}>{d < 0 ? `vencido ${cuando(p.end_date)}` : cuando(p.end_date)}</Badge>
                </div>
                <div className="between">
                  <span className="tiny faint">{p.start_date ? `Desde el ${fechaA(p.start_date)}` : ''}</span>
                  <Button size="sm" variant={tn === 'warn' || tn === 'bad' ? 'primary' : 'outline'} icon={RefreshCw} onClick={(e) => { e.stopPropagation(); renew(p) }}>Renovar</Button>
                </div>
              </div>
            </Card>
          )
        })}
      </div>

      {history.length > 0 && (
        <Card title="Anteriores" icon={FileText}>
          <div className="list">
            {history.map((p) => (
              <div key={p.id} className="list-item clickable" onClick={() => setSheet(p)}>
                <IconTile icon={ICON[p.type] ?? FileText} size={34} />
                <div className="grow">
                  <div className="strong small">{policyLabel(p.type)}{p.provider ? <span className="muted"> · {p.provider}</span> : null}</div>
                  <div className="tiny muted">{p.start_date ? `${fechaA(p.start_date)} – ` : 'Hasta '}{fechaA(p.end_date)}</div>
                </div>
                <span className="small num muted">{p.cost != null ? eur(p.cost) : '—'}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
      <span className="only-mobile"><Fab icon={Plus} label="Añadir papel" onClick={() => setSheet({})} /></span>
      <PolicySheet value={sheet} onClose={() => setSheet(null)} onSaved={setSheet} />
    </div>
  )
}

function PolicySheet({ value, onClose, onSaved }: { value: VehiclePolicy | Partial<VehiclePolicy> | null; onClose: () => void; onSaved: (p: VehiclePolicy) => void }) {
  const { vehicle } = useCoche()
  const editing = value && 'id' in value && value.id ? (value as VehiclePolicy) : null
  const [f, setF] = useState({ type: 'seguro' as VehiclePolicy['type'], provider: '', number: '', start: '', end: '', cost: '', remind: '30', notes: '' })
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!value) return
    const start = value.start_date ?? (editing ? '' : todayStr())
    setF({
      type: value.type ?? 'seguro', provider: value.provider ?? '', number: value.policy_number ?? '', start,
      end: value.end_date ?? (start ? addDaysStr(plusYear(start), -1) : ''), cost: value.cost != null ? String(value.cost).replace('.', ',') : '',
      remind: String(value.remind_days_before ?? 30), notes: value.notes ?? '',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const C = parseNum(f.cost), R = parseNum(f.remind)
  const endError = f.start && f.end && f.end < f.start ? 'Tiene que ser después de «Desde»' : null
  const valid = !!f.end && !endError && R != null && R >= 0

  const save = async () => {
    setBusy(true)
    const row = {
      vehicle_id: vehicle.id, type: f.type, provider: f.provider.trim() || null, policy_number: f.number.trim() || null,
      start_date: f.start || null, end_date: f.end, cost: C != null ? r2(C) : null, remind_days_before: Math.round(R ?? 30), notes: f.notes.trim() || null,
    }
    const saved = await intenta(async () => editing ? api.update('vehicle_policies', editing.id, row) : api.insert('vehicle_policies', row), 'Guardado')
    setBusy(false)
    if (saved) {
      api.changed('reminders') // la base crea o mueve su recordatorio
      if (editing) onClose(); else onSaved(saved) // al crear, se queda abierta para adjuntar la póliza
    }
  }
  const remove = async () => {
    if (!editing || !(await confirmar(`¿Borrar ${policyLabel(editing.type).toLowerCase()} hasta el ${fechaA(editing.end_date)}?`, { detail: 'También se quita su recordatorio.', danger: true }))) return
    const ok = await intenta(async () => {
      await api.removeWhere('reminders', [['entity_type', 'eq', 'poliza'], ['entity_id', 'eq', editing.id]])
      await api.remove('vehicle_policies', editing.id)
      return true
    }, 'Borrado')
    if (ok) onClose()
  }

  const remindOn = f.end && R != null ? addDaysStr(f.end, -Math.round(R)) : null
  return (
    <Sheet open={!!value} onClose={onClose} title={editing ? policyLabel(editing.type) : 'Nuevo papel'}
      footer={<>
        {editing && <Button variant="danger" icon={Trash2} onClick={remove} style={{ marginRight: 'auto' }}>Borrar</Button>}
        <Button variant="ghost" onClick={onClose}>{editing ? 'Cerrar' : 'Cancelar'}</Button>
        <Button variant="primary" onClick={save} loading={busy} disabled={!valid}>Guardar</Button>
      </>}>
      <Group label="Tipo"><Segmented value={f.type} onChange={(v) => setF({ ...f, type: v })} options={POLICY_TYPES.map((t) => ({ value: t.value, label: t.value === 'impuesto' ? 'Impuesto' : t.label }))} /></Group>
      <div className="form-grid">
        <Field label={f.type === 'impuesto' ? 'Ayuntamiento' : f.type === 'itv' ? 'Estación' : 'Compañía'}>
          <Input value={f.provider} onChange={(e) => setF({ ...f, provider: e.target.value })} placeholder={f.type === 'seguro' ? 'Mapfre, Línea Directa…' : ''} />
        </Field>
        <Field label={f.type === 'seguro' ? 'Nº de póliza' : 'Referencia'}><Input value={f.number} onChange={(e) => setF({ ...f, number: e.target.value })} /></Field>
        <Field label="Desde"><Input type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field>
        <Field label="Hasta" hint={endError ? <span style={{ color: 'var(--danger)' }}>{endError}</span> : f.end ? cuando(f.end) : undefined}>
          <Input type="date" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} />
        </Field>
        <Field label="Coste (€)"><Input inputMode="decimal" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} placeholder="0,00" /></Field>
        <Field label="Avisar días antes" hint={remindOn ? `Aviso el ${fechaA(remindOn)}` : undefined}>
          <Input type="number" inputMode="numeric" min={0} max={365} value={f.remind} onChange={(e) => setF({ ...f, remind: e.target.value })} />
        </Field>
        <Field label="Notas" full><Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Coberturas, teléfono de asistencia…" /></Field>
      </div>
      {editing && (
        <div className="coche-section">
          <h4 className="row"><Paperclip size={16} /> {f.type === 'seguro' ? 'Póliza' : 'Documento'}</h4>
          <Attachments entityType="poliza" entityId={editing.id} allow={['archivo', 'foto']} />
        </div>
      )}
    </Sheet>
  )
}
