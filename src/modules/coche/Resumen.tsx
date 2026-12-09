// /coche — cifras del coche, próximos avisos, recordatorios y gráficos.
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Gauge, Droplet, Euro, Fuel, CalendarDays, Wallet, Shield, ClipboardCheck, Landmark, BadgeCheck, Wrench, Bell, Check, TrendingUp, BarChart3, Plus, Disc, Hammer } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts'
import { api, useList } from '../../lib/api'
import { eur, eur0, num, fecha, fechaA, cuando, daysUntil, fmt, todayStr, toDateStr } from '../../lib/format'
import { Card, Stat, Loading, Empty, Button, IconButton, Segmented, Badge, intenta } from '../../ui'
import { useCoche, useCarData, tooltipStyle, axisProps } from './shared'
import { tramos, avgL100, avgPrice, currentKm, sums, alerts, vehicleReminders, toneColor, prettyTitle, sortFuel, type Alert } from './calc'

const ALERT_ICON: Record<string, LucideIcon> = {
  seguro: Shield, itv: ClipboardCheck, impuesto: Landmark, garantia: BadgeCheck, revision: Wrench, reparacion: Hammer, neumaticos: Disc, otro: Wrench,
}

export default function Resumen() {
  const { vehicle } = useCoche()
  const { fuel, services, policies, loading } = useCarData(vehicle.id)
  const rem = useList('reminders', { where: [['entity_type', 'in', ['poliza', 'servicio']], ['done', 'eq', false]], order: [['due_date', 'asc']] })
  const nav = useNavigate()

  const d = useMemo(() => {
    const t = tramos(fuel.data)
    const km = currentKm(vehicle, fuel.data, services.data)
    const l100 = avgL100(t)
    const price = avgPrice(fuel.data)
    const y = todayStr().slice(0, 4)
    const priceYear = avgPrice(fuel.data.filter((f) => f.date.startsWith(y)))
    const s = sums(fuel.data, services.data, policies.data)
    const driven = km - Number(vehicle.initial_km || 0)
    return {
      t, km, l100, price, priceYear, s,
      perKm: l100 != null && price != null ? (l100 / 100) * price : null,
      perKmAll: driven > 0 ? s.all / driven : null,
      alerts: alerts(policies.data, services.data, km),
      reminders: vehicleReminders(rem.data, policies.data, services.data),
    }
  }, [fuel.data, services.data, policies.data, rem.data, vehicle])

  if (loading) return <Loading />
  const empty = !fuel.data.length && !services.data.length && !policies.data.length

  return (
    <div className="stack-lg">
      <Avisos list={d.alerts} onOpen={(a) => nav(a.kind === 'poliza' ? `/coche/papeles?id=${a.id}` : `/coche/mantenimiento?id=${a.id}`)} />

      {empty ? (
        <Card>
          <Empty icon={Fuel} title="Empieza apuntando un repostaje" text="Con dos depósitos llenos ya sale el consumo."
            action={<div className="row-wrap" style={{ justifyContent: 'center' }}>
              <Button variant="primary" icon={Plus} onClick={() => nav('/coche/repostajes?nuevo=1')}>Añadir repostaje</Button>
              <Button variant="outline" onClick={() => nav('/coche/papeles?nuevo=1')}>Añadir seguro o ITV</Button>
            </div>} />
        </Card>
      ) : (
        <Card>
          <div className="coche-stats">
            <Stat icon={Gauge} label="Km actuales" value={num(d.km)} sub={`${num(d.km - Number(vehicle.initial_km || 0))} km desde que apuntas`} />
            <Stat icon={Droplet} label="Consumo medio" value={d.l100 != null ? <>{num(d.l100, 1)}<small className="coche-unit"> L/100</small></> : '—'} sub={d.t.size ? `${d.t.size} tramos de depósito lleno` : 'Hacen falta dos llenos'} />
            <Stat icon={Euro} label="Coste por km" value={d.perKm != null ? <>{num(d.perKm, 3)}<small className="coche-unit"> €</small></> : '—'} sub={d.perKmAll != null ? `Con todo: ${num(d.perKmAll, 3)} €/km` : 'Solo combustible'} />
            <Stat icon={Fuel} label="Precio medio litro" value={d.price != null ? <>{num(d.price, 3)}<small className="coche-unit"> €</small></> : '—'} sub={d.priceYear != null ? `Este año: ${num(d.priceYear, 3)} €` : undefined} />
            <Stat icon={CalendarDays} label="Combustible este mes" value={eur0(d.s.fuelMonth)} sub={fmt(new Date(), 'MMMM')} />
            <Stat icon={CalendarDays} label="Combustible este año" value={eur0(d.s.fuelYear)} sub={todayStr().slice(0, 4)} />
            <Stat icon={Wallet} label="Gasto total del año" value={eur0(d.s.totalYear)} sub={`Mant. ${eur0(d.s.servYear)} · papeles ${eur0(d.s.polYear)}`} color="var(--primary)" />
          </div>
        </Card>
      )}

      {d.reminders.length > 0 && <Recordatorios list={d.reminders} />}

      {fuel.data.length > 0 && (
        <div className="coche-charts">
          <ConsumoChart fuel={fuel.data} t={d.t} />
          <GastoChart fuel={fuel.data} services={services.data} />
        </div>
      )}
    </div>
  )
}

function Avisos({ list, onOpen }: { list: Alert[]; onOpen: (a: Alert) => void }) {
  if (!list.length) return null
  return (
    <section className="stack-sm">
      <h3 className="coche-h">Próximos avisos</h3>
      <div className="coche-alerts">
        {list.map((a) => {
          const Icon = ALERT_ICON[a.type] ?? Bell
          const c = toneColor(a.tone)
          const big = a.days != null ? Math.abs(a.days) : a.kmLeft != null ? Math.abs(a.kmLeft) : null
          const unit = a.days != null ? (Math.abs(a.days) === 1 ? 'día' : 'días') : 'km'
          return (
            <button key={a.key} className="coche-alert" style={{ '--tone': c } as React.CSSProperties} onClick={() => onOpen(a)}>
              <span className="coche-alert-ico"><Icon size={20} /></span>
              <span className="coche-alert-body">
                <span className="coche-alert-text">{a.text}</span>
                {a.sub && <span className="coche-alert-sub">{a.sub}</span>}
              </span>
              {big != null && (
                <span className="coche-alert-count">
                  <b>{num(big)}</b>
                  <span>{(a.days ?? a.kmLeft ?? 0) < 0 ? `${unit} tarde` : unit}</span>
                </span>
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}

function Recordatorios({ list }: { list: { id: string; title: string; body: string | null; due_date: string; remind_days_before: number }[] }) {
  return (
    <Card title="Recordatorios" icon={Bell} action={<Badge>{list.length}</Badge>}>
      <div className="list">
        {list.map((r) => {
          const days = daysUntil(r.due_date)
          const tone = days < 0 ? 'bad' : days <= r.remind_days_before ? 'warn' : undefined
          return (
            <div key={r.id} className="list-item">
              <div className="grow">
                <div className="strong ellipsis">{prettyTitle(r.title)}</div>
                <div className="tiny muted">{fechaA(r.due_date)}{r.body ? ` · ${r.body}` : ''}</div>
              </div>
              <Badge tone={tone}>{cuando(r.due_date)}</Badge>
              <IconButton icon={Check} label="Marcar hecho" variant="outline" size="sm"
                onClick={() => intenta(() => api.update('reminders', r.id, { done: true }), 'Hecho')} />
            </div>
          )
        })}
      </div>
    </Card>
  )
}

function ConsumoChart({ fuel, t }: { fuel: Parameters<typeof sortFuel>[0]; t: ReturnType<typeof tramos> }) {
  const [mode, setMode] = useState<'consumo' | 'precio'>('consumo')
  const data = sortFuel(fuel).map((f) => ({
    date: f.date, label: fecha(f.date),
    l100: t.get(f.id)?.l100 ?? null,
    price: f.price_per_liter ?? (Number(f.liters) > 0 ? Number(f.total) / Number(f.liters) : null),
  }))
  const pts = mode === 'consumo' ? data.filter((x) => x.l100 != null) : data
  const key = mode === 'consumo' ? 'l100' : 'price'
  return (
    <Card title={mode === 'consumo' ? 'Consumo por repostaje' : 'Precio del litro'} icon={TrendingUp}
      action={<Segmented value={mode} onChange={setMode} options={[{ value: 'consumo', label: 'L/100' }, { value: 'precio', label: '€/L' }]} />}>
      {pts.length < 2 ? <p className="small muted">Aún no hay datos suficientes.</p> : (
        <div className="coche-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={pts} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" {...axisProps} minTickGap={28} />
              <YAxis {...axisProps} domain={['auto', 'auto']} tickFormatter={(v) => num(Number(v), mode === 'consumo' ? 1 : 2)} width={48} />
              <Tooltip {...tooltipStyle} labelFormatter={(_l, p) => (p?.[0]?.payload?.date ? fechaA(p[0].payload.date) : '')}
                formatter={(v) => [mode === 'consumo' ? `${num(Number(v), 1)} L/100 km` : `${num(Number(v), 3)} €/L`, mode === 'consumo' ? 'Consumo' : 'Precio']} />
              <Line type="monotone" dataKey={key} stroke={mode === 'consumo' ? 'var(--primary)' : 'var(--accent)'} strokeWidth={2.5} dot={{ r: 2.5 }} activeDot={{ r: 5 }} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  )
}

function GastoChart({ fuel, services }: { fuel: { date: string; total: number }[]; services: { date: string; cost: number | null }[] }) {
  const data = useMemo(() => {
    const out: { ym: string; label: string; fuel: number; maint: number }[] = []
    const d = new Date(); d.setDate(1)
    for (let i = 11; i >= 0; i--) {
      const x = new Date(d.getFullYear(), d.getMonth() - i, 1)
      const ym = toDateStr(x).slice(0, 7)
      out.push({ ym, label: fmt(x, 'MMM'), fuel: 0, maint: 0 })
    }
    const idx = new Map(out.map((o, i) => [o.ym, i]))
    for (const f of fuel) { const i = idx.get(f.date.slice(0, 7)); if (i != null) out[i].fuel += Number(f.total) || 0 }
    for (const s of services) { const i = idx.get(s.date.slice(0, 7)); if (i != null) out[i].maint += Number(s.cost) || 0 }
    return out
  }, [fuel, services])
  return (
    <Card title="Gasto por mes" icon={BarChart3}>
      <div className="coche-chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" {...axisProps} />
            <YAxis {...axisProps} tickFormatter={(v) => eur0(Number(v))} width={56} />
            <Tooltip {...tooltipStyle} cursor={{ fill: 'var(--surface-2)' }} labelFormatter={(_l, p) => (p?.[0]?.payload?.ym ? fmt(p[0].payload.ym + '-01', 'MMMM yyyy') : '')}
              formatter={(v, name) => [eur(Number(v)), name]} />
            <Legend iconType="circle" iconSize={9} wrapperStyle={{ fontSize: '.82rem' }} />
            <Bar dataKey="fuel" name="Combustible" stackId="a" fill="var(--primary)" />
            <Bar dataKey="maint" name="Mantenimiento" stackId="a" fill="var(--accent)" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}
