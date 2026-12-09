import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, ListOrdered, Receipt, Scale } from 'lucide-react'
import { useList } from '../../lib/api'
import { useSession } from '../../lib/session'
import { eur, fechaLarga, cap } from '../../lib/format'
import type { Expense } from '../../lib/types'
import { Page, Card, Button, Fab, Input, Select, Segmented, Badge, Avatar, Empty, Loading } from '../../ui'
import { TABS, useCats, catInfo, CatTile, PeriodNav } from './common'
import { GastoSheet } from './GastoSheet'
import { sumCts, monthKey, thisMonth, addMonths, mesNombre, esSaldo } from './lib'

type Tipo = 'todos' | 'compartido' | 'personal' | 'ajustes'
const e = (c: number) => eur(c / 100)

export default function Gastos() {
  const s = useSession()
  const nav = useNavigate()
  const { cats, byId, loading: lc } = useCats()
  const [mes, setMes] = useState(thisMonth())
  const desde = `${mes}-01`, hasta = `${addMonths(mes, 1)}-01`
  const { data: rows, loading: le } = useList('expenses', { where: [['date', 'gte', desde], ['date', 'lt', hasta]], order: [['date', 'desc'], ['created_at', 'desc']] })
  const [cat, setCat] = useState('')
  const [persona, setPersona] = useState<string>('todos')
  const [tipo, setTipo] = useState<Tipo>('todos')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [sel, setSel] = useState<Expense | null>(null)

  const filtrados = useMemo(() => {
    const t = q.trim().toLowerCase()
    return rows.filter((x) =>
      monthKey(x.date) === mes &&
      (!cat || (cat === 'none' ? !x.category_id : x.category_id === cat)) &&
      (persona === 'todos' || (persona === 'ambos' ? !x.paid_by : x.paid_by === persona)) &&
      (tipo === 'todos' || (tipo === 'ajustes' ? x.is_adjustment : x.split === tipo && !x.is_adjustment)) &&
      (!t || x.description.toLowerCase().includes(t) || catInfo(byId, x.category_id).name.toLowerCase().includes(t)))
  }, [rows, mes, cat, persona, tipo, q, byId])

  const dias = useMemo(() => {
    const m = new Map<string, Expense[]>()
    for (const x of filtrados) { if (!m.has(x.date)) m.set(x.date, []); m.get(x.date)!.push(x) }
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [filtrados])

  const total = sumCts(filtrados, (x) => x.amount)
  const hayFiltro = !!cat || persona !== 'todos' || tipo !== 'todos' || !!q.trim()
  const hayAmbos = rows.some((x) => !x.paid_by)

  function abrir(x: Expense | null) {
    if (x?.bill_id) { nav(`/dinero/facturas?id=${x.bill_id}`); return }
    setSel(x); setOpen(true)
  }

  const actions = <span className="hide-mobile"><Button variant="primary" icon={Plus} onClick={() => abrir(null)}>Gasto</Button></span>
  if (lc) return <Page title="Dinero" tabs={TABS}><Loading /></Page>

  const personas = [
    { value: 'todos', label: 'Todos' },
    ...[s.me, s.partner].filter(Boolean).map((p) => ({ value: p!.id, label: p!.display_name })),
    ...(hayAmbos ? [{ value: 'ambos', label: 'Los dos' }] : []),
  ]

  return (
    <Page title="Dinero" tabs={TABS} actions={actions}>
      <div className="between din-toolbar">
        <PeriodNav label={cap(mesNombre(mes))} onPrev={() => setMes(addMonths(mes, -1))} onNext={() => setMes(addMonths(mes, 1))} nextDisabled={mes >= thisMonth()} />
        <div className="din-total">
          <span className="tiny muted">{hayFiltro ? 'Total filtrado' : 'Total del mes'} · {filtrados.length}</span>
          <b className="num">{e(total)}</b>
        </div>
      </div>

      <div className="din-filters">
        <div className="din-search"><Input icon={Search} placeholder="Buscar concepto" value={q} onChange={(ev) => setQ(ev.target.value)} /></div>
        <div className="din-filter-cat">
          <Select value={cat} onChange={(ev) => setCat(ev.target.value)} placeholder="Todas las categorías"
            options={[...cats.map((c) => ({ value: c.id, label: c.name })), { value: 'none', label: 'Sin categoría' }]} />
        </div>
        <Segmented value={persona} onChange={setPersona} options={personas} />
        <Segmented value={tipo} onChange={setTipo} options={[{ value: 'todos', label: 'Todo' }, { value: 'compartido', label: 'Compartidos' }, { value: 'personal', label: 'Personales' }, { value: 'ajustes', label: 'Ajustes' }]} />
      </div>

      {le ? <Loading /> : dias.length === 0 ? (
        <Card>
          <Empty icon={ListOrdered} title={hayFiltro ? 'Nada con estos filtros' : 'Sin gastos este mes'}
            action={hayFiltro
              ? <Button onClick={() => { setCat(''); setPersona('todos'); setTipo('todos'); setQ('') }}>Quitar filtros</Button>
              : <Button variant="primary" icon={Plus} onClick={() => abrir(null)}>Añadir gasto</Button>} />
        </Card>
      ) : (
        <div className="stack">
          {dias.map(([d, xs]) => (
            <Card key={d} className="din-day">
              <div className="din-day-head">
                <span>{cap(fechaLarga(d))}</span>
                <span className="num">{e(sumCts(xs, (x) => x.amount))}</span>
              </div>
              <div className="list">
                {xs.map((x) => {
                  const c = catInfo(byId, x.category_id)
                  const saldo = esSaldo(x)
                  return (
                    <div key={x.id} className={`list-item clickable ${x.is_adjustment ? 'din-adj' : ''}`} onClick={() => abrir(x)}>
                      {x.is_adjustment && !x.category_id ? <span className="din-adj-tile"><Scale size={18} /></span> : <CatTile cat={c} size={38} />}
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="strong ellipsis">{x.description}</div>
                        <div className="row-wrap din-meta">
                          <span className="tiny muted">{x.is_adjustment && !x.category_id ? (saldo ? 'Saldo' : 'Ajuste') : c.name}</span>
                          {x.bill_id && <Badge tone="info"><Receipt size={11} /> factura</Badge>}
                          {x.is_adjustment && !saldo && <Badge tone="primary">Ajuste</Badge>}
                          {x.split === 'personal' && <Badge>Personal</Badge>}
                        </div>
                      </div>
                      <Avatar id={x.paid_by} size={24} />
                      <span className={`num strong din-w-amt ${x.amount < 0 ? 'din-neg' : ''}`}>{x.amount < 0 ? '−' : ''}{eur(Math.abs(x.amount))}</span>
                    </div>
                  )
                })}
              </div>
            </Card>
          ))}
        </div>
      )}

      <div className="only-mobile"><Fab icon={Plus} label="Nuevo gasto" onClick={() => abrir(null)} /></div>
      <GastoSheet open={open} onClose={() => setOpen(false)} gasto={sel} cats={cats} defaultDate={mes === thisMonth() ? undefined : `${mes}-01`} />
    </Page>
  )
}
