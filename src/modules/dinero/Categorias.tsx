import { useEffect, useState } from 'react'
import { Plus, ChevronUp, ChevronDown, Trash2, Euro, Tags, Check } from 'lucide-react'
import { api, useList } from '../../lib/api'
import { eur } from '../../lib/format'
import type { ExpenseCategory } from '../../lib/types'
import { Page, Card, Button, IconButton, Sheet, Field, Input, Switch, Badge, Empty, Loading, intenta, confirmar, toast } from '../../ui'
import { TABS, useCats, CatTile } from './common'
import { ICONS, CAT_COLORS, parseImporte, importeTexto, cts, thisMonth, addMonths } from './lib'

export default function Categorias() {
  const { cats, loading } = useCats()
  const m = thisMonth()
  const { data: gastos } = useList('expenses', { where: [['date', 'gte', `${m}-01`], ['date', 'lt', `${addMonths(m, 1)}-01`]] })
  const [open, setOpen] = useState(false)
  const [sel, setSel] = useState<ExpenseCategory | null>(null)

  const gastadoMes = (id: string) => gastos.filter((g) => g.category_id === id).reduce((a, g) => a + cts(g.amount), 0)

  async function mover(i: number, dir: -1 | 1) {
    const j = i + dir
    if (j < 0 || j >= cats.length) return
    const orden = [...cats]
    ;[orden[i], orden[j]] = [orden[j], orden[i]]
    await intenta(async () => {
      for (let k = 0; k < orden.length; k++) if (orden[k].sort !== k + 1) await api.update('expense_categories', orden[k].id, { sort: k + 1 })
    })
  }

  const actions = <Button variant="primary" icon={Plus} onClick={() => { setSel(null); setOpen(true) }}>Categoría</Button>
  if (loading) return <Page title="Dinero" tabs={TABS}><Loading /></Page>

  return (
    <Page title="Dinero" tabs={TABS} actions={actions}>
      {cats.length === 0 ? (
        <Card><Empty icon={Tags} title="Sin categorías" action={<Button variant="primary" icon={Plus} onClick={() => { setSel(null); setOpen(true) }}>Crear categoría</Button>} /></Card>
      ) : (
        <Card className="din-cats">
          <div className="list">
            {cats.map((c, i) => {
              const g = gastadoMes(c.id)
              return (
                <div key={c.id} className="list-item clickable" onClick={() => { setSel(c); setOpen(true) }}>
                  <CatTile cat={c} size={38} />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="strong ellipsis">{c.name}</div>
                    <div className="row-wrap din-meta">
                      {c.is_supply && <Badge tone="info">Suministro</Badge>}
                      {c.monthly_budget ? <span className="tiny muted num">{eur(g / 100)} de {eur(c.monthly_budget)} este mes</span>
                        : g !== 0 ? <span className="tiny muted num">{eur(g / 100)} este mes</span> : null}
                    </div>
                  </div>
                  <div className="row din-order" onClick={(ev) => ev.stopPropagation()}>
                    <IconButton size="sm" icon={ChevronUp} label="Subir" onClick={() => mover(i, -1)} disabled={i === 0} />
                    <IconButton size="sm" icon={ChevronDown} label="Bajar" onClick={() => mover(i, 1)} disabled={i === cats.length - 1} />
                  </div>
                </div>
              )
            })}
          </div>
        </Card>
      )}
      <CategoriaSheet open={open} onClose={() => setOpen(false)} cat={sel} nextSort={cats.reduce((a, c) => Math.max(a, c.sort), 0) + 1} />
    </Page>
  )
}

function CategoriaSheet({ open, onClose, cat, nextSort }: { open: boolean; onClose: () => void; cat: ExpenseCategory | null; nextSort: number }) {
  const [name, setName] = useState('')
  const [color, setColor] = useState(CAT_COLORS[0])
  const [icon, setIcon] = useState('wallet')
  const [budget, setBudget] = useState('')
  const [supply, setSupply] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(cat?.name ?? ''); setColor(cat?.color ?? CAT_COLORS[0]); setIcon(cat?.icon ?? 'wallet')
    setBudget(cat?.monthly_budget ? importeTexto(cat.monthly_budget) : ''); setSupply(cat?.is_supply ?? false)
  }, [open, cat])

  const b = budget.trim() ? parseImporte(budget) : null
  const valido = name.trim().length > 0 && (!budget.trim() || (b != null && b >= 0))

  async function guardar() {
    if (!valido) { toast(name.trim() ? 'Revisa el presupuesto' : 'Ponle un nombre', 'error'); return }
    setBusy(true)
    const row = { name: name.trim(), color, icon, monthly_budget: b && b > 0 ? b : null, is_supply: supply }
    const ok = await intenta(async () => { if (cat) await api.update('expense_categories', cat.id, row); else await api.insert('expense_categories', { ...row, sort: nextSort }); return true }, 'Categoría guardada')
    setBusy(false)
    if (ok) onClose()
  }
  async function borrar() {
    if (!cat) return
    if (!(await confirmar(`¿Borrar «${cat.name}»?`, { danger: true, detail: 'Sus gastos y facturas se quedan sin categoría.' }))) return
    const ok = await intenta(async () => {
      await api.updateWhere('expenses', [['category_id', 'eq', cat.id]], { category_id: null })
      await api.updateWhere('bills', [['category_id', 'eq', cat.id]], { category_id: null })
      await api.remove('expense_categories', cat.id)
      return true
    }, 'Categoría borrada')
    if (ok) onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={cat ? 'Categoría' : 'Nueva categoría'}
      footer={<>
        {cat && <Button variant="ghost" icon={Trash2} onClick={borrar}>Borrar</Button>}
        <span className="grow" />
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button variant="primary" onClick={guardar} loading={busy} disabled={!valido}>Guardar</Button>
      </>}>
      <form className="stack" onSubmit={(ev) => { ev.preventDefault(); guardar() }}>
        <div className="row">
          <CatTile cat={{ icon, color }} size={48} />
          <div className="grow"><Field label="Nombre"><Input value={name} onChange={(ev) => setName(ev.target.value)} placeholder="Mascotas, Gimnasio…" autoFocus={!cat} /></Field></div>
        </div>
        <Field label="Color">
          <div className="din-swatches">
            {CAT_COLORS.map((c) => (
              <button type="button" key={c} className={`din-swatch ${color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={c}>
                {color === c && <Check size={15} />}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Icono">
          <div className="din-icons">
            {Object.entries(ICONS).map(([k, Ico]) => (
              <button type="button" key={k} className={`din-icon ${icon === k ? 'on' : ''}`} style={icon === k ? { background: color, borderColor: color } : undefined} onClick={() => setIcon(k)} aria-label={k}>
                <Ico size={19} />
              </button>
            ))}
          </div>
        </Field>
        <Field label="Presupuesto mensual" hint="Déjalo vacío si no quieres tope">
          <Input icon={Euro} inputMode="decimal" placeholder="Sin presupuesto" value={budget} onChange={(ev) => setBudget(ev.target.value)} />
        </Field>
        <Switch on={supply} onChange={setSupply} label="Es un suministro de casa (sale en Facturas)" />
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
