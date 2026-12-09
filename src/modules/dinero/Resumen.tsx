import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Wallet, TrendingUp, TrendingDown, Zap, Users, Handshake, Target, Flame, ArrowUpRight, Repeat, Scale } from 'lucide-react'
import { ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { useList } from '../../lib/api'
import { useSession } from '../../lib/session'
import { eur, eur0 } from '../../lib/format'
import type { Expense } from '../../lib/types'
import { Page, Card, Button, Segmented, Stat, Avatar, Empty, Loading, Dot, Badge, Progress, confirmar, intenta } from '../../ui'
import { TABS, useCats, catInfo, CatTile, PeriodNav } from './common'
import { GastoSheet } from './GastoSheet'
import { cts, sumCts, monthKey, thisMonth, addMonths, mesNombre, mesCorto, mesSolo, saldoCts, saldar, esSaldo, tooltipStyle } from './lib'

type Modo = 'mes' | 'año'
const e = (c: number) => eur(c / 100)
const pct = (a: number, b: number) => (b === 0 ? null : Math.round((a / b) * 100))
const signed = (c: number) => (c > 0 ? '+' : c < 0 ? '−' : '') + eur(Math.abs(c) / 100)

export default function Resumen() {
  const s = useSession()
  const nav = useNavigate()
  const { cats, byId, loading: lc } = useCats()
  const { data: all, loading: le } = useList('expenses', { order: [['date', 'desc']] })
  const [modo, setModo] = useState<Modo>('mes')
  const [mes, setMes] = useState(thisMonth())
  const [anio, setAnio] = useState(Number(thisMonth().slice(0, 4)))
  const [vista, setVista] = useState<'categorias' | 'total'>('categorias')
  const [nuevo, setNuevo] = useState(false)
  const hoyMes = thisMonth()

  const r = useMemo(() => {
    const byMonth = new Map<string, Expense[]>()
    for (const x of all) { const k = monthKey(x.date); if (!byMonth.has(k)) byMonth.set(k, []); byMonth.get(k)!.push(x) }
    const firstMonth = all.length ? all.reduce((m, x) => (monthKey(x.date) < m ? monthKey(x.date) : m), monthKey(all[0].date)) : hoyMes
    const rows = (keys: string[]) => keys.flatMap((k) => byMonth.get(k) ?? [])
    const catCts = (xs: Expense[]) => { const m = new Map<string, number>(); for (const x of xs) { const k = x.category_id ?? ''; m.set(k, (m.get(k) ?? 0) + cts(x.amount)) } return m }

    // Periodo elegido y su comparación
    let keys: string[], prevKeys: string[], label: string, prevLabel: string
    if (modo === 'mes') {
      keys = [mes]; prevKeys = [addMonths(mes, -1)]; label = mesNombre(mes); prevLabel = mesSolo(addMonths(mes, -1))
    } else {
      const lastM = String(anio) === hoyMes.slice(0, 4) ? Number(hoyMes.slice(5)) : 12
      keys = Array.from({ length: lastM }, (_, i) => `${anio}-${String(i + 1).padStart(2, '0')}`)
      prevKeys = keys.map((k) => addMonths(k, -12)); label = String(anio)
      prevLabel = lastM === 12 ? String(anio - 1) : `ene–${mesSolo(keys[keys.length - 1]).slice(0, 3)} ${anio - 1}`
    }
    const cur = rows(keys)
    const total = sumCts(cur, (x) => x.amount)
    const prevTotal = sumCts(rows(prevKeys), (x) => x.amount)

    // Media: los 12 meses anteriores al periodo (solo los que ya tienen historia)
    const avgKeys = Array.from({ length: 12 }, (_, i) => addMonths(keys[0], -(i + 1))).filter((k) => k >= firstMonth)
    const avgTotal = sumCts(rows(avgKeys), (x) => x.amount)
    const avgMes = avgKeys.length ? Math.round(avgTotal / avgKeys.length) : null
    const avgRef = avgMes == null ? null : avgMes * keys.length // en el año, la media por los meses que lleva

    const supply = sumCts(cur.filter((x) => x.category_id && byId.get(x.category_id)?.is_supply), (x) => x.amount)

    // Quién ha pagado (sin los movimientos de saldar)
    const people = [s.me, s.partner].filter(Boolean).map((p) => p!.id)
    const pagos = [...people, null].map((pid) => {
      const xs = cur.filter((x) => (x.paid_by ?? null) === pid && !esSaldo(x))
      return { pid, total: sumCts(xs, (x) => x.amount), comp: sumCts(xs.filter((x) => x.split === 'compartido'), (x) => x.amount), pers: sumCts(xs.filter((x) => x.split === 'personal'), (x) => x.amount) }
    }).filter((p) => p.pid !== null || p.total !== 0)

    // Por categoría
    const cc = catCts(cur)
    const porCat = [...cc.entries()].filter(([, v]) => v !== 0).map(([id, v]) => ({ id, cat: catInfo(byId, id || null), cents: v })).sort((a, b) => b.cents - a.cents)

    // Barras: 12 meses
    const barKeys = modo === 'mes' ? Array.from({ length: 12 }, (_, i) => addMonths(mes, i - 11)) : Array.from({ length: 12 }, (_, i) => `${anio}-${String(i + 1).padStart(2, '0')}`)
    const barCats = new Set<string>()
    const barras = barKeys.map((k) => {
      const m = catCts(byMonth.get(k) ?? [])
      const row: Record<string, number | string> = { k, label: mesCorto(k), total: [...m.values()].reduce((a, b) => a + b, 0) / 100 }
      for (const [id, v] of m) if (v !== 0) { row['c' + id] = v / 100; barCats.add(id) }
      return row
    })
    const barOrder = porCat.map((p) => p.id).filter((id) => barCats.has(id))
    for (const id of barCats) if (!barOrder.includes(id)) barOrder.push(id)

    // Presupuestos
    const presupuestos = cats.filter((c) => (c.monthly_budget ?? 0) > 0).map((c) => {
      const budget = cts(c.monthly_budget) * keys.length
      const spent = cc.get(c.id) ?? 0
      return { cat: c, budget, spent, p: budget ? spent / budget : 0 }
    }).sort((a, b) => b.p - a.p)

    // Conceptos repetidos
    const conc = new Map<string, { label: string; n: number; cents: number; cat: string | null }>()
    for (const x of cur) {
      if (esSaldo(x)) continue
      const k = x.description.trim().toLowerCase()
      const o = conc.get(k) ?? { label: x.description.trim(), n: 0, cents: 0, cat: x.category_id }
      o.n++; o.cents += cts(x.amount); conc.set(k, o)
    }
    const repetidos = [...conc.values()].filter((c) => c.n >= 2).sort((a, b) => b.cents - a.cents).slice(0, 5)

    // Subidas frente a la media (o frente al año anterior)
    const refCat = modo === 'mes' ? catCts(rows(avgKeys)) : catCts(rows(prevKeys))
    const refDiv = modo === 'mes' ? avgKeys.length : 1
    const subidas = refDiv === 0 ? [] : [...new Set([...cc.keys()])].map((id) => {
      const ref = Math.round((refCat.get(id) ?? 0) / refDiv)
      const now = cc.get(id) ?? 0
      return { id, cat: catInfo(byId, id || null), now, ref, diff: now - ref }
    }).filter((x) => x.id && x.diff > 0 && x.ref > 0).sort((a, b) => b.diff - a.diff).slice(0, 5)

    const saldo = s.partner ? saldoCts(all, s.uid, s.partner.id) : 0
    return { keys, label, prevLabel, cur, total, prevTotal, avgRef, avgN: avgKeys.length, supply, pagos, porCat, barras, barOrder, presupuestos, repetidos, subidas, saldo }
  }, [all, modo, mes, anio, byId, cats, s.me, s.partner, s.uid, hoyMes])

  if (lc || le) return <Page title="Dinero" tabs={TABS}><Loading /></Page>

  const positivos = r.porCat.filter((p) => p.cents > 0)
  const diffPrev = r.total - r.prevTotal
  const diffAvg = r.avgRef == null ? null : r.total - r.avgRef
  const upColor = (d: number) => (d > 0 ? 'var(--danger)' : d < 0 ? 'var(--success)' : undefined)
  const debtor = r.saldo > 0 ? s.partner : s.me
  const creditor = r.saldo > 0 ? s.me : s.partner

  async function onSaldar() {
    if (!debtor || !creditor || r.saldo === 0) return
    const amt = e(Math.abs(r.saldo))
    if (!(await confirmar(`¿Saldar ${amt}?`, { detail: `${debtor.display_name} le paga ${amt} a ${creditor.display_name}. Se apunta como ajuste y no cuenta como gasto.`, ok: 'Saldar' }))) return
    await intenta(() => saldar(debtor.id, creditor.id, Math.abs(r.saldo), debtor.display_name, creditor.display_name), 'Cuentas saldadas')
  }

  const actions = <Button variant="primary" icon={Plus} onClick={() => setNuevo(true)}>Gasto</Button>
  const sheet = <GastoSheet open={nuevo} onClose={() => setNuevo(false)} gasto={null} cats={cats} />

  if (!all.length) {
    return (
      <Page title="Dinero" tabs={TABS} actions={actions}>
        <Card><Empty icon={Wallet} title="Aún no hay gastos" text="Apunta el primero o añade una factura de casa." action={
          <div className="row-wrap" style={{ justifyContent: 'center' }}>
            <Button variant="primary" icon={Plus} onClick={() => setNuevo(true)}>Añadir gasto</Button>
            <Button onClick={() => nav('/dinero/facturas')}>Ir a facturas</Button>
          </div>} /></Card>
        {sheet}
      </Page>
    )
  }

  const nextDisabled = modo === 'mes' ? mes >= hoyMes : anio >= Number(hoyMes.slice(0, 4))

  return (
    <Page title="Dinero" tabs={TABS} actions={actions}>
      <div className="between din-toolbar">
        <Segmented value={modo} onChange={setModo} options={[{ value: 'mes', label: 'Mes' }, { value: 'año', label: 'Año' }]} />
        <PeriodNav label={r.label} nextDisabled={nextDisabled}
          onPrev={() => (modo === 'mes' ? setMes(addMonths(mes, -1)) : setAnio(anio - 1))}
          onNext={() => (modo === 'mes' ? setMes(addMonths(mes, 1)) : setAnio(anio + 1))} />
      </div>

      <div className="din-stats">
        <Card className="tight"><Stat icon={Wallet} label={modo === 'mes' ? 'Gastado en el mes' : 'Gastado en el año'} value={e(r.total)} sub={`${r.cur.filter((x) => !esSaldo(x)).length} movimientos`} /></Card>
        <Card className="tight">
          <Stat icon={diffPrev > 0 ? TrendingUp : TrendingDown} color={upColor(diffPrev)} label={`Frente a ${r.prevLabel}`} value={signed(diffPrev)}
            sub={<>{e(r.prevTotal)}{pct(diffPrev, r.prevTotal) != null && <> · {diffPrev > 0 ? '+' : ''}{pct(diffPrev, r.prevTotal)} %</>}</>} />
        </Card>
        <Card className="tight">
          {diffAvg == null ? <Stat icon={Scale} label="Frente a la media" value="—" sub="Aún sin historia" />
            : <Stat icon={Scale} color={upColor(diffAvg)} label={`Frente a la media${r.avgN < 12 ? ` (${r.avgN} m)` : ' (12 m)'}`} value={signed(diffAvg)}
              sub={<>{modo === 'mes' ? 'Media' : 'Media × meses'}: {e(r.avgRef!)}{pct(diffAvg, r.avgRef!) != null && <> · {diffAvg > 0 ? '+' : ''}{pct(diffAvg, r.avgRef!)} %</>}</>} />}
        </Card>
        <Card className="tight" onClick={() => nav('/dinero/facturas')}>
          <Stat icon={Zap} color="var(--warning)" label="Suministros" value={e(r.supply)} sub={r.total > 0 ? `${pct(r.supply, r.total)} % del gasto` : '—'} />
        </Card>
      </div>

      <div className="din-two">
        <Card title="Quién ha pagado" icon={Users}>
          <div className="stack">
            <div className="list">
              {r.pagos.map((p) => (
                <div key={p.pid ?? 'ambos'} className="list-item">
                  <Avatar id={p.pid} size={34} />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="strong">{s.name(p.pid)}</div>
                    <div className="tiny muted">{e(p.comp)} compartido · {e(p.pers)} personal</div>
                  </div>
                  <span className="num strong">{e(p.total)}</span>
                </div>
              ))}
            </div>
            {s.partner && (
              <div className={`din-saldo ${r.saldo === 0 ? 'ok' : ''}`}>
                <Handshake size={20} />
                <div className="grow">
                  {r.saldo === 0 ? <b>Estáis en paz</b> : <b>{debtor!.display_name} le debe {e(Math.abs(r.saldo))} a {creditor!.display_name}</b>}
                  <div className="tiny muted">Saldo acumulado · los compartidos van al 50 %</div>
                </div>
                {r.saldo !== 0 && <Button size="sm" variant="primary" onClick={onSaldar}>Saldar</Button>}
              </div>
            )}
          </div>
        </Card>

        <Card title="Por categoría" icon={Target}>
          {positivos.length === 0 ? <Empty title="Sin gastos en este periodo" action={<Button icon={Plus} onClick={() => setNuevo(true)}>Añadir gasto</Button>} /> : (
            <div className="din-donut-wrap">
              <div className="din-donut">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={positivos.map((p) => ({ name: p.cat.name, value: p.cents / 100, color: p.cat.color }))} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="100%" paddingAngle={1.5} stroke="none" isAnimationActive={false}>
                      {positivos.map((p) => <Cell key={p.id} fill={p.cat.color} />)}
                    </Pie>
                    <Tooltip {...tooltipStyle} formatter={(v) => eur(Number(v))} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="din-donut-center"><span className="tiny muted">Total</span><b>{eur0(r.total / 100)}</b></div>
              </div>
              <div className="list grow din-catlist">
                {r.porCat.map((p) => (
                  <div key={p.id} className="din-catrow">
                    <Dot color={p.cat.color} size={10} />
                    <span className="grow ellipsis">{p.cat.name}</span>
                    <span className="tiny muted num">{r.total > 0 ? `${((p.cents / r.total) * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %` : ''}</span>
                    <span className="num strong din-w-amt">{e(p.cents)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      <Card title={modo === 'mes' ? 'Últimos 12 meses' : `Mes a mes en ${anio}`} icon={TrendingUp}
        action={<Segmented value={vista} onChange={setVista} options={[{ value: 'categorias', label: 'Por categoría' }, { value: 'total', label: 'Total' }]} />}>
        <div className="din-bars">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={r.barras} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="label" tick={{ fill: 'var(--text-3)', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'var(--text-3)', fontSize: 12 }} axisLine={false} tickLine={false} width={52} tickFormatter={(v) => eur0(Number(v))} />
              <Tooltip {...tooltipStyle} formatter={(v) => eur(Number(v))} />
              {vista === 'total'
                ? <Bar dataKey="total" name="Total" fill="var(--primary)" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                    {r.barras.map((b) => <Cell key={String(b.k)} fill={r.keys.includes(String(b.k)) ? 'var(--primary)' : 'color-mix(in srgb, var(--primary) 45%, transparent)'} />)}
                  </Bar>
                : r.barOrder.map((id) => { const c = catInfo(byId, id || null); return <Bar key={id} dataKey={'c' + id} name={c.name} stackId="a" fill={c.color} isAnimationActive={false} /> })}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="din-two">
        <Card title="Presupuestos" icon={Target} action={<Button size="sm" variant="ghost" onClick={() => nav('/dinero/categorias')}>Ajustar</Button>}>
          {r.presupuestos.length === 0 ? (
            <Empty title="Sin presupuestos" text="Ponle un tope mensual a alguna categoría." action={<Button onClick={() => nav('/dinero/categorias')}>Poner presupuestos</Button>} />
          ) : (
            <div className="stack">
              {r.presupuestos.map((b) => {
                const color = b.p > 1 ? 'var(--danger)' : b.p > 0.8 ? 'var(--warning)' : 'var(--success)'
                return (
                  <div key={b.cat.id} className="stack-sm">
                    <div className="row">
                      <CatTile cat={b.cat} size={30} />
                      <span className="grow strong ellipsis">{b.cat.name}</span>
                      <span className="small num"><b style={{ color: b.p > 0.8 ? color : undefined }}>{e(b.spent)}</b> <span className="muted">/ {e(b.budget)}</span></span>
                    </div>
                    <Progress value={b.spent} max={b.budget} color={color} />
                    <div className="tiny muted">{b.p > 1 ? `Te has pasado ${e(b.spent - b.budget)}` : `Quedan ${e(b.budget - b.spent)}`} · {Math.round(b.p * 100)} %</div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>

        <Card title="En qué se nos va el dinero" icon={Flame}>
          <div className="stack">
            <section className="stack-sm">
              <h4 className="din-h4">Top categorías</h4>
              {positivos.slice(0, 5).map((p, i) => (
                <div key={p.id} className="din-top">
                  <span className="din-rank">{i + 1}</span><CatTile cat={p.cat} size={28} />
                  <span className="grow ellipsis">{p.cat.name}</span><span className="num strong">{e(p.cents)}</span>
                </div>
              ))}
              {positivos.length === 0 && <span className="small muted">Nada en este periodo.</span>}
            </section>
            <section className="stack-sm">
              <h4 className="din-h4"><Repeat size={14} /> Lo que más se repite</h4>
              {r.repetidos.length === 0 ? <span className="small muted">Ningún concepto repetido.</span> : r.repetidos.map((c) => (
                <div key={c.label} className="din-top">
                  <CatTile cat={catInfo(byId, c.cat)} size={28} />
                  <span className="grow ellipsis">{c.label} <span className="tiny muted">× {c.n}</span></span><span className="num strong">{e(c.cents)}</span>
                </div>
              ))}
            </section>
            <section className="stack-sm">
              <h4 className="din-h4"><ArrowUpRight size={14} /> Lo que más sube {modo === 'mes' ? 'frente a la media' : `frente a ${anio - 1}`}</h4>
              {r.subidas.length === 0 ? <span className="small muted">Nada por encima de lo normal.</span> : r.subidas.map((x) => (
                <div key={x.id} className="din-top">
                  <CatTile cat={x.cat} size={28} />
                  <span className="grow ellipsis">{x.cat.name} <span className="tiny muted">{modo === 'mes' ? 'media' : String(anio - 1)} {e(x.ref)}</span></span>
                  <Badge tone="bad">+{e(x.diff)}</Badge>
                </div>
              ))}
            </section>
          </div>
        </Card>
      </div>
      {sheet}
    </Page>
  )
}
