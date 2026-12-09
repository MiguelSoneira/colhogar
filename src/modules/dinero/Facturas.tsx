import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Receipt, AlertTriangle, Check, CalendarClock } from 'lucide-react'
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from 'recharts'
import { useList } from '../../lib/api'
import { useSession } from '../../lib/session'
import { eur, fecha, fechaA, cuando, daysUntil, num } from '../../lib/format'
import type { Bill, ExpenseCategory } from '../../lib/types'
import { Page, Card, Button, Chip, Select, Badge, Empty, Loading, Avatar, intenta } from '../../ui'
import { TABS, useCats, catInfo, CatTile } from './common'
import { FacturaSheet } from './FacturaSheet'
import { cts, sumCts, monthsBetween, monthKey, mesCorto, saveBill, tooltipStyle } from './lib'

const e = (c: number) => eur(c / 100)
const DIA = 86400000
const dias = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00') - Date.parse(a + 'T12:00:00')) / DIA) + 1

/** Media mensual de un grupo de facturas: por días de periodo si los tienen todas; si no, por la cadencia entre facturas. */
function mediaMensualCts(bs: Bill[]) {
  if (!bs.length) return 0
  const total = sumCts(bs, (b) => b.amount)
  if (bs.every((b) => b.period_start && b.period_end)) {
    const d = bs.reduce((a, b) => a + dias(b.period_start!, b.period_end!), 0)
    return d > 0 ? Math.round((total * 365.25) / 12 / d) : total
  }
  if (bs.length === 1) return total
  const sorted = [...bs].sort((a, b) => a.issue_date.localeCompare(b.issue_date))
  const meses = monthsBetween(monthKey(sorted[0].issue_date), monthKey(sorted[sorted.length - 1].issue_date))
  const cadencia = meses / (sorted.length - 1) || 1
  return Math.round(total / (sorted.length * cadencia))
}

export default function Facturas() {
  const s = useSession()
  const { cats, byId, loading: lc } = useCats()
  const { data: bills, loading: lb } = useList('bills', { order: [['issue_date', 'desc']] })
  const [params, setParams] = useSearchParams()
  const [catF, setCatF] = useState<string | null>(null)
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const [open, setOpen] = useState(false)
  const [sel, setSel] = useState<Bill | null>(null)
  const [defCat, setDefCat] = useState<string | null>(null)

  const supplies = cats.filter((c) => c.is_supply)

  // ?id= abre la factura (desde un gasto vinculado o un aviso)
  const qid = params.get('id')
  useEffect(() => {
    if (!qid || lb) return
    const b = bills.find((x) => x.id === qid)
    if (b) { setSel(b); setOpen(true); setYear(b.issue_date.slice(0, 4)) }
    params.delete('id'); setParams(params, { replace: true })
  }, [qid, lb, bills, params, setParams])

  const years = useMemo(() => {
    const ys = new Set(bills.map((b) => b.issue_date.slice(0, 4)))
    ys.add(String(new Date().getFullYear()))
    return [...ys].sort().reverse()
  }, [bills])

  const filtered = bills.filter((b) => b.issue_date.startsWith(year) && (!catF || b.category_id === catF))
  const pendientes = bills.filter((b) => !b.paid).sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'))

  const tarjetas = (catF ? supplies.filter((c) => c.id === catF) : supplies)
    .map((c) => ({ cat: c, bs: filtered.filter((b) => b.category_id === c.id).sort((a, b) => a.issue_date.localeCompare(b.issue_date)) }))
    .filter((t) => t.bs.length > 0)
  const otras = filtered.filter((b) => !b.category_id || !byId.get(b.category_id)?.is_supply)

  function abrir(b: Bill | null, cat: string | null = null) { setSel(b); setDefCat(cat ?? catF ?? supplies[0]?.id ?? null); setOpen(true) }
  async function marcarPagada(b: Bill) {
    await intenta(() => saveBill(b.id, { paid: true, paid_by: b.paid_by ?? s.uid }, cats), 'Marcada como pagada')
  }

  const actions = <Button variant="primary" icon={Plus} onClick={() => abrir(null)}>Factura</Button>
  if (lc || lb) return <Page title="Dinero" tabs={TABS}><Loading /></Page>

  return (
    <Page title="Dinero" tabs={TABS} actions={actions}>
      {pendientes.length > 0 && (
        <Card title="Por pagar" icon={CalendarClock} className="din-pending">
          <div className="list">
            {pendientes.map((b) => {
              const c = catInfo(byId, b.category_id)
              const d = b.due_date ? daysUntil(b.due_date) : null
              const tone = d == null ? undefined : d < 0 ? 'bad' : d <= 7 ? 'warn' : 'info'
              return (
                <div key={b.id} className="list-item clickable" onClick={() => abrir(b)}>
                  <CatTile cat={c} size={36} />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="strong ellipsis">{b.supplier || c.name}</div>
                    <div className="tiny muted ellipsis">{c.name}{b.concept ? ` · ${b.concept}` : ''}</div>
                  </div>
                  {b.due_date ? <Badge tone={tone}>{d! < 0 ? <AlertTriangle size={12} /> : null}{d! < 0 ? `Vencida ${cuando(b.due_date)}` : `Vence ${cuando(b.due_date)}`}</Badge> : <Badge>Sin vencimiento</Badge>}
                  <span className="num strong din-w-amt">{eur(b.amount)}</span>
                  <Button size="sm" icon={Check} onClick={(ev) => { ev.stopPropagation(); marcarPagada(b) }}><span className="hide-mobile">Pagada</span></Button>
                </div>
              )
            })}
          </div>
        </Card>
      )}

      <div className="between din-toolbar">
        <div className="row-wrap">
          <Chip on={!catF} onClick={() => setCatF(null)}>Todas</Chip>
          {supplies.map((c) => <Chip key={c.id} on={catF === c.id} color={c.color} onClick={() => setCatF(catF === c.id ? null : c.id)}>{c.name}</Chip>)}
        </div>
        <div style={{ width: 110 }}><Select value={year} onChange={(ev) => setYear(ev.target.value)} options={years.map((y) => ({ value: y, label: y }))} /></div>
      </div>

      {tarjetas.length === 0 && otras.length === 0 ? (
        <Card><Empty icon={Receipt} title={`Sin facturas en ${year}`} text="Luz, gas, agua, internet… cada factura apunta también su gasto." action={<Button variant="primary" icon={Plus} onClick={() => abrir(null)}>Añadir factura</Button>} /></Card>
      ) : (
        <div className="din-bills-grid">
          {tarjetas.map((t) => <SuministroCard key={t.cat.id} cat={t.cat} bs={t.bs} onAdd={() => abrir(null, t.cat.id)} onOpen={(b) => abrir(b)} />)}
        </div>
      )}

      {filtered.length > 0 && (
        <Card title={`Facturas de ${year}`} icon={Receipt} action={<span className="small muted num">{filtered.length} · <b className="din-text">{e(sumCts(filtered, (b) => b.amount))}</b></span>}>
          <div className="list">
            {filtered.map((b) => {
              const c = catInfo(byId, b.category_id)
              return (
                <div key={b.id} className="list-item clickable" onClick={() => abrir(b)}>
                  <CatTile cat={c} size={36} />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="strong ellipsis">{b.supplier || c.name}{b.concept ? <span className="muted"> · {b.concept}</span> : null}</div>
                    <div className="tiny muted ellipsis">
                      {fechaA(b.issue_date)}
                      {b.period_start && b.period_end ? ` · ${fecha(b.period_start)} – ${fecha(b.period_end)}` : ''}
                      {b.consumption != null ? ` · ${num(b.consumption, b.consumption % 1 ? 1 : 0)} ${b.consumption_unit ?? ''}` : ''}
                    </div>
                  </div>
                  {!b.paid ? <Badge tone="warn">Sin pagar</Badge> : <span className="hide-mobile"><Avatar id={b.paid_by} size={24} /></span>}
                  <span className="num strong din-w-amt">{eur(b.amount)}</span>
                </div>
              )
            })}
          </div>
        </Card>
      )}

      <FacturaSheet open={open} onClose={() => setOpen(false)} bill={sel} cats={cats} defaultCat={defCat} />
    </Page>
  )
}

function SuministroCard({ cat, bs, onAdd, onOpen }: { cat: ExpenseCategory; bs: Bill[]; onAdd: () => void; onOpen: (b: Bill) => void }) {
  const last = bs[bs.length - 1]
  const media = mediaMensualCts(bs)
  const conC = bs.filter((b) => b.consumption != null && b.consumption > 0)
  const unidad = conC.length ? conC[conC.length - 1].consumption_unit : null
  const consumo = conC.reduce((a, b) => a + Number(b.consumption), 0)
  const precio = consumo > 0 ? sumCts(conC, (b) => b.amount) / 100 / consumo : null
  const total = sumCts(bs, (b) => b.amount)
  const data = bs.map((b) => ({ label: mesCorto(monthKey(b.period_end ?? b.issue_date)), importe: cts(b.amount) / 100, consumo: b.consumption }))
  const hayConsumo = conC.length > 0

  return (
    <Card className="din-supply">
      <div className="row">
        <CatTile cat={cat} size={42} />
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="strong">{cat.name}</div>
          <div className="tiny muted ellipsis">{last.supplier ?? '—'} · {bs.length} {bs.length === 1 ? 'factura' : 'facturas'}</div>
        </div>
        <Button size="sm" variant="ghost" icon={Plus} onClick={onAdd}>Añadir</Button>
      </div>
      <div className="din-supply-stats">
        <div className="clickable" onClick={() => onOpen(last)}>
          <span className="lbl">Última</span><b className="num">{eur(last.amount)}</b><span className="tiny muted">{fecha(last.issue_date)}</span>
        </div>
        <div><span className="lbl">Media / mes</span><b className="num">{e(media)}</b><span className="tiny muted">Total {e(total)}</span></div>
        <div>
          <span className="lbl">Precio medio</span>
          <b className="num">{precio != null && unidad ? `${precio.toLocaleString('es-ES', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} €` : '—'}</b>
          <span className="tiny muted">{precio != null && unidad ? `por ${unidad} · ${num(consumo)} ${unidad}` : 'sin consumo'}</span>
        </div>
      </div>
      {bs.length > 1 && (
        <div className="din-supply-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 6, right: 6, left: 6, bottom: 0 }}>
              <XAxis dataKey="label" tick={{ fill: 'var(--text-3)', fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
              <YAxis yAxisId="e" hide domain={['auto', 'auto']} />
              {hayConsumo && <YAxis yAxisId="c" hide orientation="right" domain={['auto', 'auto']} />}
              <Tooltip {...tooltipStyle} cursor={{ stroke: 'var(--border)' }}
                formatter={(v, name) => (name === 'Importe' ? eur(Number(v)) : `${num(Number(v))} ${unidad ?? ''}`)} />
              <Line yAxisId="e" type="monotone" dataKey="importe" name="Importe" stroke={cat.color} strokeWidth={2.5} dot={{ r: 2.5, fill: cat.color }} isAnimationActive={false} />
              {hayConsumo && <Line yAxisId="c" type="monotone" dataKey="consumo" name="Consumo" stroke="var(--text-3)" strokeWidth={1.5} strokeDasharray="4 3" dot={false} isAnimationActive={false} connectNulls />}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      {hayConsumo && bs.length > 1 && (
        <div className="row tiny muted din-legend">
          <span className="row" style={{ gap: 5 }}><i style={{ background: cat.color }} />Importe</span>
          <span className="row" style={{ gap: 5 }}><i className="dash" />Consumo ({unidad})</span>
        </div>
      )}
    </Card>
  )
}
