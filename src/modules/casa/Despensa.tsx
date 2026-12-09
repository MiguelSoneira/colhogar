import { useState } from 'react'
import { Plus, Minus, Search, ShoppingCart, Trash2, Package, Refrigerator, Snowflake, Archive } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { api, useList } from '../../lib/api'
import { daysUntil, fecha, todayStr } from '../../lib/format'
import type { PantryItem } from '../../lib/types'
import { Page, Card, Button, IconButton, Field, Input, Select, Segmented, Badge, Empty, Loading, Sheet, Stat, intenta, confirmar, toast } from '../../ui'
import { TABS, UNITS, norm, guessCategory, cantidad, stepFor, parseNum, numInput } from './shared'

type Loc = PantryItem['location']
const LOCS: { value: Loc; icon: LucideIcon }[] = [
  { value: 'Despensa', icon: Archive },
  { value: 'Nevera', icon: Refrigerator },
  { value: 'Congelador', icon: Snowflake },
]
const round = (n: number) => Math.round(n * 1000) / 1000

/** 'bad' caducado, 'warn' caduca en ≤3 días */
function expiry(d: string | null): { tone?: 'bad' | 'warn'; text: string } | null {
  if (!d) return null
  const n = daysUntil(d)
  if (n < 0) return { tone: 'bad', text: n === -1 ? 'Caducó ayer' : `Caducó hace ${-n} días` }
  if (n === 0) return { tone: 'bad', text: 'Caduca hoy' }
  if (n <= 3) return { tone: 'warn', text: n === 1 ? 'Caduca mañana' : `Caduca en ${n} días` }
  return { text: `Hasta el ${fecha(d)}` }
}

export default function Despensa() {
  const pantry = useList('pantry_items', { order: [['name', 'asc']] })
  const [q, setQ] = useState('')
  const [loc, setLoc] = useState<Loc | 'all'>('all')
  const [edit, setEdit] = useState<PantryItem | 'new' | null>(null)

  if (pantry.loading) return <Page title="Casa" tabs={TABS}><Loading /></Page>

  const all = pantry.data
  const caducados = all.filter((p) => p.expires_on && daysUntil(p.expires_on) < 0).length
  const pronto = all.filter((p) => p.expires_on && daysUntil(p.expires_on) >= 0 && daysUntil(p.expires_on) <= 3).length
  const agotados = all.filter((p) => Number(p.quantity) <= 0).length
  const filtered = all.filter((p) => (loc === 'all' || p.location === loc) && (!q.trim() || norm(p.name).includes(norm(q))))

  async function step(p: PantryItem, dir: 1 | -1) {
    const quantity = Math.max(0, round(Number(p.quantity) + dir * stepFor(p.unit)))
    pantry.setData((d) => d.map((x) => (x.id === p.id ? { ...x, quantity } : x)))
    await intenta(() => api.update('pantry_items', p.id, { quantity, updated_at: new Date().toISOString() }))
  }

  async function toList(p: PantryItem) {
    await intenta(async () => {
      let list = (await api.list('shopping_lists', { where: [['archived', 'eq', false]], order: [['created_at', 'asc']], limit: 1 }))[0]
      if (!list) list = await api.insert('shopping_lists', { name: 'Compra', archived: false })
      const items = await api.list('shopping_items', { where: [['list_id', 'eq', list.id], ['checked', 'eq', false]] })
      if (items.some((i) => norm(i.name) === norm(p.name))) { toast(`${p.name} ya está en «${list.name}»`); return }
      const prod = (await api.list('products')).find((x) => norm(x.name) === norm(p.name))
      const unit = prod?.default_unit ?? p.unit
      await api.insert('shopping_items', {
        list_id: list.id, name: p.name, quantity: unit === 'g' || unit === 'ml' ? 500 : 1, unit,
        category: prod?.category ?? guessCategory(p.name), price: prod?.last_price ?? null, product_id: prod?.id ?? null, source: 'manual', checked: false,
      })
      toast(`${p.name}, a «${list.name}»`)
    })
  }

  const sections = (loc === 'all' ? LOCS : LOCS.filter((l) => l.value === loc)).map((l) => ({ ...l, items: filtered.filter((p) => p.location === l.value) }))

  return (
    <Page title="Casa" subtitle="Lo que hay en casa" tabs={TABS} actions={<Button variant="primary" icon={Plus} onClick={() => setEdit('new')}>Añadir</Button>}>
      {!all.length ? (
        <Card><Empty icon={Package} title="La despensa está vacía" text="Al terminar una compra se llena sola." action={<Button variant="primary" icon={Plus} onClick={() => setEdit('new')}>Añadir producto</Button>} /></Card>
      ) : (
        <>
          <Card className="tight">
            <div className="casa-summary">
              <Stat label="Productos" value={all.length} sub={agotados ? `${agotados} agotados` : 'Nada agotado'} />
              <Stat label="Caducados" value={caducados} color={caducados ? 'var(--danger)' : undefined} sub={caducados ? 'Revisar' : 'Ninguno'} />
              <Stat label="Caducan pronto" value={pronto} color={pronto ? 'var(--warning)' : undefined} sub="En 3 días o menos" />
            </div>
          </Card>

          <div className="between" style={{ flexWrap: 'wrap', rowGap: 10 }}>
            <Segmented value={loc} onChange={setLoc} options={[{ value: 'all', label: 'Todo' }, ...LOCS.map((l) => ({ value: l.value, label: l.value, icon: l.icon }))]} />
            <div style={{ flex: '1 1 220px', maxWidth: 340 }}><Input icon={Search} value={q} placeholder="Buscar" onChange={(e) => setQ(e.target.value)} type="search" /></div>
          </div>

          {!filtered.length ? (
            <Card><Empty icon={Search} title="No hay nada así" action={<Button variant="ghost" onClick={() => { setQ(''); setLoc('all') }}>Ver todo</Button>} /></Card>
          ) : (
            <div className="grid-2" style={{ gridTemplateColumns: loc === 'all' ? 'repeat(auto-fill, minmax(330px, 1fr))' : '1fr' }}>
              {sections.filter((sec) => sec.items.length || loc !== 'all').map((sec) => (
                <Card key={sec.value} title={sec.value} icon={sec.icon} action={<span className="casa-loc-count">{sec.items.length}</span>}>
                  {!sec.items.length ? <Empty icon={sec.icon} title="Vacío" /> : (
                    <div>
                      {sec.items.map((p) => {
                        const ex = expiry(p.expires_on)
                        const out = Number(p.quantity) <= 0
                        return (
                          <div key={p.id} className="casa-item">
                            <div className="casa-item-main" onClick={() => setEdit(p)}>
                              <div className="casa-item-name"><span className="ellipsis" style={out ? { color: 'var(--text-3)' } : undefined}>{p.name}</span></div>
                              <div className="casa-item-meta">
                                {out && <Badge>Agotado</Badge>}
                                {ex && (ex.tone ? <Badge tone={ex.tone}>{ex.text}</Badge> : <span>{ex.text}</span>)}
                              </div>
                            </div>
                            <div className="casa-item-side">
                              <div className="casa-stepper">
                                <button type="button" aria-label="Quitar uno" disabled={out} onClick={() => step(p, -1)}><Minus size={15} /></button>
                                <span className="q">{cantidad(Number(p.quantity), p.unit)}</span>
                                <button type="button" aria-label="Añadir uno" onClick={() => step(p, 1)}><Plus size={15} /></button>
                              </div>
                              <IconButton icon={ShoppingCart} size="sm" variant={out ? 'primary' : 'ghost'} label="Añadir a la compra" onClick={() => toList(p)} />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </>
      )}
      {edit && <PantryForm key={edit === 'new' ? 'new' : edit.id} value={edit} defaultLoc={loc === 'all' ? 'Despensa' : loc} onClose={() => setEdit(null)} onToList={toList} />}
    </Page>
  )
}

function PantryForm({ value, defaultLoc, onClose, onToList }: { value: PantryItem | 'new'; defaultLoc: Loc; onClose: () => void; onToList: (p: PantryItem) => Promise<void> }) {
  const p = value === 'new' ? null : value
  const [f, setF] = useState({ name: p?.name ?? '', quantity: numInput(p?.quantity ?? 1), unit: p?.unit ?? 'ud', location: p?.location ?? defaultLoc, expires_on: p?.expires_on ?? '' })
  const set = (x: Partial<typeof f>) => setF((v) => ({ ...v, ...x }))
  const units = UNITS.includes(f.unit) ? UNITS : [f.unit, ...UNITS]

  const save = () => intenta(async () => {
    if (!f.name.trim()) throw new Error('Pon un nombre')
    const row = { name: f.name.trim(), quantity: Math.max(0, parseNum(f.quantity) ?? 0), unit: f.unit, location: f.location, expires_on: f.expires_on || null, updated_at: new Date().toISOString() }
    if (p) await api.update('pantry_items', p.id, row)
    else await api.insert('pantry_items', row)
    onClose()
  }, 'Guardado')
  const del = async () => {
    if (!p || !(await confirmar(`¿Borrar «${p.name}» de la despensa?`, { danger: true }))) return
    await intenta(() => api.remove('pantry_items', p.id), 'Borrado')
    onClose()
  }

  return (
    <Sheet open onClose={onClose} title={p ? p.name : 'Añadir a la despensa'} footer={<>
      {p && <Button variant="danger" icon={Trash2} onClick={del} style={{ marginRight: 'auto' }}>Borrar</Button>}
      {p && <Button variant="outline" icon={ShoppingCart} onClick={() => onToList(p)}>A la compra</Button>}
      <Button variant="primary" onClick={save}>Guardar</Button>
    </>}>
      <div className="form-grid">
        <Field label="Producto" full><Input autoFocus={!p} value={f.name} placeholder="Garbanzos cocidos" onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Cantidad"><Input inputMode="decimal" value={f.quantity} onChange={(e) => set({ quantity: e.target.value })} /></Field>
        <Field label="Unidad"><Select value={f.unit} onChange={(e) => set({ unit: e.target.value })} options={units.map((u) => ({ value: u, label: u }))} /></Field>
        <Field label="Dónde" full>
          <Segmented value={f.location} onChange={(v) => set({ location: v })} options={LOCS.map((l) => ({ value: l.value, label: l.value, icon: l.icon }))} />
        </Field>
        <Field label="Caduca" full>
          <div className="row">
            <Input type="date" value={f.expires_on} min={p ? undefined : todayStr()} onChange={(e) => set({ expires_on: e.target.value })} />
            {f.expires_on && <Button variant="ghost" onClick={() => set({ expires_on: '' })}>Quitar</Button>}
          </div>
        </Field>
      </div>
    </Sheet>
  )
}
