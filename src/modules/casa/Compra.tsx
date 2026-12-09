import { useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Check, ShoppingCart, ShoppingBag, Settings2, CornerDownLeft, Search, Archive, Trash2, UtensilsCrossed, Receipt } from 'lucide-react'
import { api, useList } from '../../lib/api'
import { useSession } from '../../lib/session'
import { eur, todayStr } from '../../lib/format'
import type { Product, ShoppingItem, ShoppingList } from '../../lib/types'
import { Page, Card, Button, IconButton, Field, Input, Select, Textarea, Switch, Chip, Badge, Avatar, Stat, Empty, Loading, Sheet, PersonPicker, intenta, confirmar, toast } from '../../ui'
import { TABS, CAT_NAMES, UNITS, catEmoji, guessCategory, norm, parseQuick, cantidad, priceUnit, lineTotal, locationFor, parseNum, numInput } from './shared'

export default function Compra() {
  const s = useSession()
  const [params, setParams] = useSearchParams()
  const lists = useList('shopping_lists', { where: [['archived', 'eq', false]], order: [['created_at', 'asc']] })
  const items = useList('shopping_items', { order: [['created_at', 'asc']] })
  const products = useList('products', { order: [['name', 'asc']] })

  const wanted = params.get('lista')
  const list = lists.data.find((l) => l.id === wanted) ?? lists.data[0] ?? null
  const listItems = useMemo(() => items.data.filter((i) => i.list_id === list?.id), [items.data, list?.id])
  const pending = listItems.filter((i) => !i.checked)
  const checked = listItems.filter((i) => i.checked)

  const [edit, setEdit] = useState<ShoppingItem | null>(null)
  const [listSheet, setListSheet] = useState<ShoppingList | 'new' | null>(null)
  const [finish, setFinish] = useState(false)

  const pick = (id: string) => setParams((p) => { p.set('lista', id); return p }, { replace: true })

  const groups = useMemo(() => {
    const by = new Map<string, ShoppingItem[]>()
    for (const it of pending) by.set(it.category, [...(by.get(it.category) ?? []), it])
    return [...by.entries()].sort((a, b) => order(a[0]) - order(b[0]))
  }, [pending])

  const sum = (arr: ShoppingItem[]) => arr.reduce((t, i) => t + (lineTotal(i.price, i.quantity, i.unit) ?? 0), 0)
  const total = sum(listItems)
  const sinPrecio = listItems.filter((i) => i.price == null).length

  async function add(text: string, product?: Product) {
    if (!list) return
    const p = parseQuick(text)
    const name = product?.name ?? p.name
    if (!name) return
    const prod = product ?? products.data.find((x) => norm(x.name) === norm(name))
    const unit = p.unit ?? prod?.default_unit ?? 'ud'
    const price = prod?.last_price != null && priceUnit(unit) === priceUnit(prod.default_unit) ? prod.last_price : null
    const same = pending.find((i) => norm(i.name) === norm(name) && i.unit === unit)
    if (same) {
      const q = round(same.quantity + p.quantity)
      await intenta(() => api.update('shopping_items', same.id, { quantity: q }), `${same.name}: ahora ${cantidad(q, unit)}`)
      return
    }
    await intenta(() => api.insert('shopping_items', {
      list_id: list.id, name, quantity: p.quantity, unit, category: prod?.category ?? guessCategory(name),
      price, product_id: prod?.id ?? null, source: 'manual', checked: false,
    }))
  }

  async function toggle(it: ShoppingItem) {
    const on = !it.checked
    items.setData((d) => d.map((x) => (x.id === it.id ? { ...x, checked: on, checked_by: on ? s.uid : null } : x)))
    await intenta(() => api.update('shopping_items', it.id, { checked: on, checked_by: on ? s.uid : null }))
  }

  if (lists.loading || items.loading) return <Page title="Casa" tabs={TABS}><Loading /></Page>

  return (
    <Page
      title="Casa"
      subtitle={list ? `${list.name}${list.store ? ` · ${list.store}` : ''}` : 'Lista de la compra'}
      tabs={TABS}
      actions={list && <Button variant="primary" icon={ShoppingBag} disabled={!checked.length} onClick={() => setFinish(true)}>Terminar compra</Button>}
    >
      {!list ? (
        <Card>
          <Empty icon={ShoppingCart} title="No hay ninguna lista" text="Crea una para empezar a apuntar." action={<Button variant="primary" icon={Plus} onClick={() => setListSheet('new')}>Nueva lista</Button>} />
        </Card>
      ) : (
        <>
          <div className="casa-lists">
            {lists.data.map((l) => {
              const n = items.data.filter((i) => i.list_id === l.id && !i.checked).length
              return <Chip key={l.id} on={l.id === list.id} onClick={() => pick(l.id)}>{l.name}<span className="casa-count">{n}</span></Chip>
            })}
            <IconButton icon={Plus} size="sm" label="Nueva lista" onClick={() => setListSheet('new')} />
            <IconButton icon={Settings2} size="sm" label="Ajustes de la lista" onClick={() => setListSheet(list)} />
          </div>

          <QuickAdd products={products.data} onAdd={add} />

          <Card className="tight">
            <div className="casa-summary">
              <Stat label="Por comprar" value={pending.length} sub={`de ${listItems.length}`} />
              <Stat label="Estimado" value={eur(total)} sub={sinPrecio ? `${sinPrecio} sin precio` : 'Todo con precio'} />
              <Stat label="En el carro" value={checked.length} sub={checked.length ? eur(sum(checked)) : '—'} color={checked.length ? 'var(--success)' : undefined} />
            </div>
          </Card>

          <Card>
            {!listItems.length ? (
              <Empty icon={ShoppingCart} title="La lista está vacía" text="Escribe arriba lo que falta y pulsa Enter." />
            ) : (
              <div>
                {groups.map(([cat, arr]) => (
                  <div key={cat}>
                    <div className="casa-group-head"><span className="emo">{catEmoji(cat)}</span>{cat}<span className="faint">· {arr.length}</span></div>
                    {arr.map((it) => <ItemRow key={it.id} it={it} onToggle={() => toggle(it)} onOpen={() => setEdit(it)} />)}
                  </div>
                ))}
                {checked.length > 0 && (
                  <div>
                    <div className="casa-group-head between" style={{ paddingTop: pending.length ? 18 : 0 }}>
                      <span className="row"><ShoppingCart size={15} />En el carro<span className="faint">· {checked.length}</span></span>
                      <Button size="sm" variant="ghost" icon={ShoppingBag} onClick={() => setFinish(true)}>Terminar</Button>
                    </div>
                    {checked.map((it) => <ItemRow key={it.id} it={it} onToggle={() => toggle(it)} onOpen={() => setEdit(it)} />)}
                  </div>
                )}
              </div>
            )}
          </Card>
        </>
      )}

      <ItemSheet item={edit} lists={lists.data} onClose={() => setEdit(null)} />
      <ListSheet value={listSheet} onClose={() => setListSheet(null)} onCreated={pick} />
      {list && <FinishSheet open={finish} onClose={() => setFinish(false)} list={list} items={checked} />}
    </Page>
  )
}

const order = (cat: string) => { const i = CAT_NAMES.indexOf(cat); return i < 0 ? 99 : i }
const round = (n: number) => Math.round(n * 1000) / 1000

/* ───────── Añadir rápido ───────── */
function QuickAdd({ products, onAdd }: { products: Product[]; onAdd: (text: string, p?: Product) => Promise<void> }) {
  const [text, setText] = useState('')
  const [active, setActive] = useState(-1)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  const parsed = text.trim() ? parseQuick(text) : null

  const sugg = useMemo(() => {
    if (!parsed) return []
    const q = norm(parsed.name)
    if (!q) return []
    return products
      .filter((p) => norm(p.name).includes(q))
      .sort((a, b) => Number(norm(b.name).startsWith(q)) - Number(norm(a.name).startsWith(q)) || a.name.localeCompare(b.name))
      .slice(0, 6)
  }, [parsed?.name, products]) // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(p?: Product) {
    if (!text.trim() && !p) return
    const t = text
    setText(''); setActive(-1); setOpen(false)
    await onAdd(t, p)
    ref.current?.focus()
  }

  const exact = parsed && products.find((p) => norm(p.name) === norm(parsed.name))
  const cat = parsed ? exact?.category ?? guessCategory(parsed.name) : null

  return (
    <div className="casa-quick">
      <div className="input-group">
        <Search size={18} />
        <input
          ref={ref}
          className="input"
          value={text}
          placeholder="Añadir… «2 kg patatas», «leche»"
          onChange={(e) => { setText(e.target.value); setOpen(true); setActive(-1) }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && sugg.length) { e.preventDefault(); setOpen(true); setActive((a) => Math.min(sugg.length - 1, a + 1)) }
            else if (e.key === 'ArrowUp' && sugg.length) { e.preventDefault(); setActive((a) => Math.max(-1, a - 1)) }
            else if (e.key === 'Enter') { e.preventDefault(); submit(open && active >= 0 ? sugg[active] : undefined) }
            else if (e.key === 'Escape') { setOpen(false); setActive(-1) }
          }}
          enterKeyHint="done"
          autoComplete="off"
        />
      </div>
      <span className="casa-quick-go">
        <IconButton icon={CornerDownLeft} variant="primary" label="Añadir" disabled={!text.trim()} onMouseDown={(e) => e.preventDefault()} onClick={() => submit()} />
      </span>
      {open && sugg.length > 0 && (
        <div className="casa-suggest" onMouseDown={(e) => e.preventDefault()}>
          {sugg.map((p, i) => (
            <button key={p.id} type="button" className={i === active ? 'on' : ''} onClick={() => submit(p)}>
              <span className="emo">{catEmoji(p.category)}</span>
              <span className="grow">
                <span className="strong">{p.name}</span>
                <span className="tiny faint" style={{ display: 'block' }}>{p.category}</span>
              </span>
              {p.last_price != null && <span className="small muted num">{eur(p.last_price)}/{priceUnit(p.default_unit)}</span>}
            </button>
          ))}
        </div>
      )}
      {parsed && parsed.name && (!open || !sugg.length) && (
        <div className="casa-preview">
          <Badge>{cantidad(parsed.quantity, parsed.unit ?? exact?.default_unit ?? 'ud')}</Badge>
          <b>{exact?.name ?? parsed.name}</b>
          <span>{catEmoji(cat!)} {cat}</span>
        </div>
      )}
    </div>
  )
}

/* ───────── Fila de artículo ───────── */
function ItemRow({ it, onToggle, onOpen }: { it: ShoppingItem; onToggle: () => void; onOpen: () => void }) {
  const s = useSession()
  const lt = lineTotal(it.price, it.quantity, it.unit)
  const who = s.person(it.checked_by)
  return (
    <div className={`casa-item ${it.checked ? 'done' : ''}`}>
      <button
        type="button"
        className={`casa-check ${it.checked ? 'on' : ''}`}
        style={it.checked ? { background: s.color(it.checked_by) } : undefined}
        onClick={onToggle}
        aria-pressed={it.checked}
        aria-label={it.checked ? `Desmarcar ${it.name}` : `Marcar ${it.name}`}
        title={it.checked && who ? `Lo ha cogido ${who.display_name}` : undefined}
      >
        {it.checked && <Check size={19} strokeWidth={3} />}
      </button>
      <div className="casa-item-main" onClick={onOpen}>
        <div className="casa-item-name">
          <span className="ellipsis">{it.name}</span>
          {it.source === 'menu' && <Badge tone="info"><UtensilsCrossed size={11} />Del menú</Badge>}
        </div>
        <div className="casa-item-meta">
          <span className="num">{cantidad(it.quantity, it.unit)}</span>
          {it.price != null && <span className="num">{eur(it.price)}/{priceUnit(it.unit)}</span>}
          {it.note && <span className="ellipsis" style={{ maxWidth: 220 }}>· {it.note}</span>}
        </div>
      </div>
      <div className="casa-item-side">
        {lt != null && <span className="small strong num">{eur(lt)}</span>}
        <Avatar id={it.checked ? it.checked_by : it.added_by} size={24} />
      </div>
    </div>
  )
}

/* ───────── Editar artículo ───────── */
function ItemSheet({ item, lists, onClose }: { item: ShoppingItem | null; lists: ShoppingList[]; onClose: () => void }) {
  return item ? <ItemForm key={item.id} item={item} lists={lists} onClose={onClose} /> : null
}
function ItemForm({ item, lists, onClose }: { item: ShoppingItem; lists: ShoppingList[]; onClose: () => void }) {
  const s = useSession()
  const [f, setF] = useState({ name: item.name, quantity: numInput(item.quantity), unit: item.unit, category: item.category, price: numInput(item.price), note: item.note ?? '', list_id: item.list_id })
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))
  const units = UNITS.includes(f.unit) ? UNITS : [f.unit, ...UNITS]

  const save = () => intenta(async () => {
    if (!f.name.trim()) throw new Error('Pon un nombre')
    await api.update('shopping_items', item.id, {
      name: f.name.trim(), quantity: parseNum(f.quantity) ?? 1, unit: f.unit, category: f.category,
      price: parseNum(f.price), note: f.note.trim() || null, list_id: f.list_id,
    })
    onClose()
  }, 'Guardado')
  const del = async () => {
    if (!(await confirmar(`¿Quitar «${item.name}» de la lista?`, { danger: true, ok: 'Quitar' }))) return
    await intenta(() => api.remove('shopping_items', item.id), 'Quitado')
    onClose()
  }

  return (
    <Sheet open onClose={onClose} title={item.name} footer={<>
      <Button variant="danger" icon={Trash2} onClick={del} style={{ marginRight: 'auto' }}>Quitar</Button>
      <Button variant="ghost" onClick={onClose}>Cancelar</Button>
      <Button variant="primary" onClick={save}>Guardar</Button>
    </>}>
      <div className="form-grid">
        <Field label="Producto" full><Input value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Cantidad"><Input inputMode="decimal" value={f.quantity} onChange={(e) => set({ quantity: e.target.value })} /></Field>
        <Field label="Unidad"><Select value={f.unit} onChange={(e) => set({ unit: e.target.value })} options={units.map((u) => ({ value: u, label: u }))} /></Field>
        <Field label="Categoría"><Select value={f.category} onChange={(e) => set({ category: e.target.value })} options={CAT_NAMES.map((c) => ({ value: c, label: `${catEmoji(c)} ${c}` }))} /></Field>
        <Field label={`Precio (€/${priceUnit(f.unit)})`}><Input inputMode="decimal" placeholder="Opcional" value={f.price} onChange={(e) => set({ price: e.target.value })} /></Field>
        <Field label="Nota" full><Textarea rows={2} style={{ minHeight: 64 }} placeholder="Marca, tamaño…" value={f.note} onChange={(e) => set({ note: e.target.value })} /></Field>
        {lists.length > 1 && <Field label="Lista" full><Select value={f.list_id} onChange={(e) => set({ list_id: e.target.value })} options={lists.map((l) => ({ value: l.id, label: l.name }))} /></Field>}
      </div>
      <div className="row-wrap small muted">
        <Avatar id={item.added_by} size={22} />Lo añadió {s.name(item.added_by)}
        {item.source === 'menu' && <Badge tone="info"><UtensilsCrossed size={11} />Del menú</Badge>}
        {item.checked && <><span className="faint">·</span><Avatar id={item.checked_by} size={22} />En el carro de {s.name(item.checked_by)}</>}
      </div>
    </Sheet>
  )
}

/* ───────── Crear / ajustar lista ───────── */
function ListSheet({ value, onClose, onCreated }: { value: ShoppingList | 'new' | null; onClose: () => void; onCreated: (id: string) => void }) {
  if (!value) return null
  return <ListForm key={value === 'new' ? 'new' : value.id} value={value} onClose={onClose} onCreated={onCreated} />
}
function ListForm({ value, onClose, onCreated }: { value: ShoppingList | 'new'; onClose: () => void; onCreated: (id: string) => void }) {
  const isNew = value === 'new'
  const [name, setName] = useState(isNew ? '' : value.name)
  const [store, setStore] = useState(isNew ? '' : value.store ?? '')
  const save = () => intenta(async () => {
    if (!name.trim()) throw new Error('Ponle un nombre a la lista')
    if (isNew) {
      const r = await api.insert('shopping_lists', { name: name.trim(), store: store.trim() || null, archived: false })
      if (r) onCreated(r.id)
    } else await api.update('shopping_lists', value.id, { name: name.trim(), store: store.trim() || null })
    onClose()
  }, isNew ? 'Lista creada' : 'Guardado')
  const archive = async () => {
    if (isNew) return
    if (!(await confirmar(`¿Archivar «${value.name}»?`, { detail: 'Deja de verse aquí. Lo apuntado se conserva.', ok: 'Archivar' }))) return
    await intenta(() => api.update('shopping_lists', value.id, { archived: true }), 'Lista archivada')
    onClose()
  }
  return (
    <Sheet open onClose={onClose} title={isNew ? 'Nueva lista' : 'Ajustes de la lista'} footer={<>
      {!isNew && <Button variant="outline" icon={Archive} onClick={archive} style={{ marginRight: 'auto' }}>Archivar</Button>}
      <Button variant="ghost" onClick={onClose}>Cancelar</Button>
      <Button variant="primary" onClick={save}>{isNew ? 'Crear' : 'Guardar'}</Button>
    </>}>
      <Field label="Nombre"><Input autoFocus value={name} placeholder="Compra semanal" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} /></Field>
      <Field label="Tienda"><Input value={store} placeholder="Opcional: Mercadona, mercado…" onChange={(e) => setStore(e.target.value)} /></Field>
    </Sheet>
  )
}

/* ───────── Terminar compra ───────── */
function FinishSheet({ open, onClose, list, items }: { open: boolean; onClose: () => void; list: ShoppingList; items: ShoppingItem[] }) {
  if (!open) return null
  return <FinishForm list={list} items={items} onClose={onClose} />
}
function FinishForm({ list, items, onClose }: { list: ShoppingList; items: ShoppingItem[]; onClose: () => void }) {
  const s = useSession()
  const estimate = Math.round(items.reduce((t, i) => t + (lineTotal(i.price, i.quantity, i.unit) ?? 0), 0) * 100) / 100
  const [amount, setAmount] = useState(estimate ? numInput(estimate) : '')
  const [toPantry, setToPantry] = useState(true)
  const [toExpense, setToExpense] = useState(true)
  const [paidBy, setPaidBy] = useState<string | null>(s.uid)
  const [desc, setDesc] = useState(list.store ? `Compra en ${list.store}` : list.name)
  const [busy, setBusy] = useState(false)
  const sinPrecio = items.filter((i) => i.price == null).length

  async function done() {
    const amt = parseNum(amount)
    if (toExpense && (amt == null || amt <= 0)) { toast('Mete el importe del ticket', 'error'); return }
    setBusy(true)
    const ok = await intenta(async () => {
      const now = new Date().toISOString()
      if (toPantry) {
        const pantry = await api.list('pantry_items')
        for (const it of items) {
          const ex = pantry.find((p) => norm(p.name) === norm(it.name) && p.unit === it.unit)
          if (ex) {
            ex.quantity = round(Number(ex.quantity) + Number(it.quantity))
            await api.update('pantry_items', ex.id, { quantity: ex.quantity, updated_at: now })
          } else {
            const r = await api.insert('pantry_items', { name: it.name, quantity: it.quantity, unit: it.unit, location: locationFor(it.category), expires_on: null, updated_at: now })
            if (r) pantry.push(r)
          }
        }
      }
      if (toExpense) {
        const cat = (await api.list('expense_categories', { where: [['name', 'eq', 'Supermercado']], limit: 1 }))[0]
        await api.insert('expenses', { category_id: cat?.id ?? null, amount: amt!, date: todayStr(), description: desc.trim() || 'Compra', paid_by: paidBy, split: 'compartido', is_adjustment: false, bill_id: null })
      }
      const prods = await api.list('products')
      for (const it of items) {
        const ex = prods.find((p) => norm(p.name) === norm(it.name))
        if (ex) await api.update('products', ex.id, { category: it.category, default_unit: it.unit, ...(it.price != null ? { last_price: it.price } : {}) })
        else {
          const r = await api.insert('products', { name: it.name, category: it.category, default_unit: it.unit, last_price: it.price })
          if (r) prods.push(r)
        }
      }
      await api.removeWhere('shopping_items', [['id', 'in', items.map((i) => i.id)]])
      return true
    }, 'Compra terminada')
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <Sheet open onClose={onClose} title="Terminar compra" footer={<>
      <Button variant="ghost" onClick={onClose}>Cancelar</Button>
      <Button variant="primary" icon={Check} loading={busy} onClick={done}>Terminar compra</Button>
    </>}>
      <div className="stack-sm">
        <div className="between"><span className="strong">{items.length} {items.length === 1 ? 'producto' : 'productos'}</span><span className="small muted num">Estimado {eur(estimate)}</span></div>
        <div className="list" style={{ maxHeight: 260, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 12, padding: '0 12px' }}>
          {items.map((it) => (
            <div key={it.id} className="list-item" style={{ padding: '8px 0' }}>
              <span>{catEmoji(it.category)}</span>
              <span className="grow ellipsis">{it.name}</span>
              <span className="small muted num">{cantidad(it.quantity, it.unit)}</span>
              <span className="small strong num" style={{ minWidth: 64, textAlign: 'right' }}>{eur(lineTotal(it.price, it.quantity, it.unit))}</span>
            </div>
          ))}
        </div>
        {sinPrecio > 0 && <span className="tiny faint">{sinPrecio} sin precio: no suman en el estimado.</span>}
      </div>

      <Field label="Importe del ticket">
        <Input icon={Receipt} inputMode="decimal" value={amount} placeholder="0,00" onChange={(e) => setAmount(e.target.value)} />
      </Field>

      <Card className="flat tight">
        <div className="stack">
          <Switch on={toPantry} onChange={setToPantry} label="Pasar lo comprado a la despensa" />
          <Switch on={toExpense} onChange={setToExpense} label="Apuntar el gasto" />
          {toExpense && (
            <div className="stack" style={{ paddingLeft: 50 }}>
              <Field label="Pagó"><PersonPicker value={paidBy} onChange={setPaidBy} allowBoth={false} /></Field>
              <Field label="Concepto"><Input value={desc} onChange={(e) => setDesc(e.target.value)} /></Field>
              <span className="tiny faint">Supermercado · compartido · hoy</span>
            </div>
          )}
        </div>
      </Card>
    </Sheet>
  )
}
