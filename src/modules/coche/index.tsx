// /coche/* — resumen, repostajes, mantenimiento y papeles del coche elegido.
import { useEffect, useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { Car, Fuel, Wrench, FileText, Plus, Pencil, Trash2, LayoutDashboard } from 'lucide-react'
import { api, useList } from '../../lib/api'
import type { Vehicle } from '../../lib/types'
import { num } from '../../lib/format'
import { Page, Button, IconButton, Empty, Loading, Sheet, Field, Input, Textarea, Select, confirmar, intenta } from '../../ui'
import { Ctx } from './shared'
import { FUEL_TYPES, parseNum } from './calc'
import Resumen from './Resumen'
import Repostajes from './Repostajes'
import Mantenimiento from './Mantenimiento'
import Papeles from './Papeles'
import './coche.css'

const KEY = 'colhogar-coche-vehiculo'
const TABS = [
  { to: '/coche', label: 'Resumen', icon: LayoutDashboard, end: true },
  { to: '/coche/repostajes', label: 'Repostajes', icon: Fuel },
  { to: '/coche/mantenimiento', label: 'Mantenimiento', icon: Wrench },
  { to: '/coche/papeles', label: 'Papeles', icon: FileText },
]

export default function Coche() {
  const { data: vehicles, loading } = useList('vehicles', { order: [['created_at', 'asc']] })
  const [vid, setVid] = useState(() => localStorage.getItem(KEY) ?? '')
  const [sheet, setSheet] = useState<Vehicle | 'new' | null>(null)

  const vehicle = vehicles.find((v) => v.id === vid) ?? vehicles[0]
  useEffect(() => { if (vehicle && vehicle.id !== vid) setVid(vehicle.id) }, [vehicle, vid])
  const choose = (id: string) => { setVid(id); localStorage.setItem(KEY, id) }

  if (loading) return <Page title="Coche"><Loading /></Page>
  if (!vehicle) return (
    <Page title="Coche">
      <Empty icon={Car} title="Aún no hay ningún coche" text="Añádelo para llevar repostajes, revisiones, seguro e ITV."
        action={<Button variant="primary" icon={Plus} onClick={() => setSheet('new')}>Añadir coche</Button>} />
      <VehicleSheet value={sheet} onClose={() => setSheet(null)} onSaved={choose} />
    </Page>
  )

  const desc = [vehicle.brand, vehicle.model, vehicle.year].filter(Boolean).join(' ')
  return (
    <Ctx.Provider value={{ vehicle, vehicles, setVehicleId: choose }}>
      <Page
        title={vehicle.name}
        subtitle={<span className="coche-sub">{vehicle.plate && <span className="coche-plate">{vehicle.plate}</span>}<span>{[desc, vehicle.fuel_type].filter(Boolean).join(' · ')}</span></span>}
        tabs={TABS}
        actions={<>
          {vehicles.length > 1 && (
            <Select aria-label="Coche" value={vehicle.id} onChange={(e) => choose(e.target.value)} options={vehicles.map((v) => ({ value: v.id, label: v.name }))} style={{ width: 'auto', minWidth: 150 }} />
          )}
          <IconButton icon={Pencil} label="Editar coche" variant="outline" onClick={() => setSheet(vehicle)} />
          <Button icon={Plus} variant="outline" onClick={() => setSheet('new')}><span className="hide-mobile">Añadir coche</span></Button>
        </>}
      >
        <Routes>
          <Route index element={<Resumen />} />
          <Route path="repostajes" element={<Repostajes />} />
          <Route path="mantenimiento" element={<Mantenimiento />} />
          <Route path="papeles" element={<Papeles />} />
          <Route path="*" element={<Navigate to="/coche" replace />} />
        </Routes>
      </Page>
      <VehicleSheet value={sheet} onClose={() => setSheet(null)} onSaved={choose} />
    </Ctx.Provider>
  )
}

function VehicleSheet({ value, onClose, onSaved }: { value: Vehicle | 'new' | null; onClose: () => void; onSaved: (id: string) => void }) {
  const editing = value && value !== 'new' ? value : null
  const [f, setF] = useState({ name: '', plate: '', brand: '', model: '', year: '', fuel_type: 'gasolina', initial_km: '', notes: '' })
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!value) return
    const v = value === 'new' ? null : value
    setF({
      name: v?.name ?? '', plate: v?.plate ?? '', brand: v?.brand ?? '', model: v?.model ?? '', year: v?.year ? String(v.year) : '',
      fuel_type: v?.fuel_type ?? 'gasolina', initial_km: v ? String(v.initial_km ?? 0) : '', notes: v?.notes ?? '',
    })
  }, [value])
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  const save = async () => {
    setBusy(true)
    const row = {
      name: f.name.trim(), plate: f.plate.trim().toUpperCase() || null, brand: f.brand.trim() || null, model: f.model.trim() || null,
      year: f.year ? Number(f.year) : null, fuel_type: f.fuel_type, initial_km: Math.round(parseNum(f.initial_km) ?? 0), notes: f.notes.trim() || null,
    }
    const r = await intenta(async () => editing ? api.update('vehicles', editing.id, row) : api.insert('vehicles', row), editing ? 'Coche guardado' : 'Coche añadido')
    setBusy(false)
    if (r) { onSaved(r.id); onClose() }
  }
  const remove = async () => {
    if (!editing) return
    if (!(await confirmar(`¿Borrar ${editing.name}?`, { detail: 'Se borran también sus repostajes, mantenimientos y papeles. Los gastos apuntados en Dinero se quedan.', danger: true }))) return
    const ok = await intenta(async () => {
      const w: [string, 'eq', string][] = [['vehicle_id', 'eq', editing.id]]
      const [svc, pol] = await Promise.all([api.list('vehicle_services', { where: w }), api.list('vehicle_policies', { where: w })])
      const ids = [...svc.map((s) => s.id), ...pol.map((p) => p.id)]
      if (ids.length) await api.removeWhere('reminders', [['entity_id', 'in', ids]])
      await api.removeWhere('fuel_logs', w)
      await api.removeWhere('vehicle_services', w)
      await api.removeWhere('vehicle_policies', w)
      await api.remove('vehicles', editing.id)
      return true
    }, 'Coche borrado')
    if (ok) { localStorage.removeItem(KEY); onClose() }
  }

  return (
    <Sheet open={!!value} onClose={onClose} title={editing ? 'Editar coche' : 'Añadir coche'}
      footer={<>
        {editing && <Button variant="danger" icon={Trash2} onClick={remove} style={{ marginRight: 'auto' }}>Borrar</Button>}
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button variant="primary" onClick={save} loading={busy} disabled={!f.name.trim()}>Guardar</Button>
      </>}>
      <div className="form-grid">
        <Field label="Nombre" full><Input value={f.name} onChange={set('name')} placeholder="El Golf" autoFocus /></Field>
        <Field label="Matrícula"><Input value={f.plate} onChange={set('plate')} placeholder="1234 ABC" /></Field>
        <Field label="Combustible"><Select value={f.fuel_type} onChange={set('fuel_type')} options={FUEL_TYPES.map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1) }))} /></Field>
        <Field label="Marca"><Input value={f.brand} onChange={set('brand')} placeholder="Volkswagen" /></Field>
        <Field label="Modelo"><Input value={f.model} onChange={set('model')} placeholder="Golf" /></Field>
        <Field label="Año"><Input type="number" inputMode="numeric" min={1950} max={2100} value={f.year} onChange={set('year')} /></Field>
        <Field label="Km iniciales" hint={f.initial_km ? `${num(parseNum(f.initial_km) ?? 0)} km` : 'Los que tenía al empezar a apuntar'}>
          <Input type="number" inputMode="numeric" min={0} value={f.initial_km} onChange={set('initial_km')} placeholder="0" />
        </Field>
        <Field label="Notas" full><Textarea value={f.notes} onChange={set('notes')} placeholder="Presión de ruedas, aceite que lleva…" /></Field>
      </div>
    </Sheet>
  )
}
