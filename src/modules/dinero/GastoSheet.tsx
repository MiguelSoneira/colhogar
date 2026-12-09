import { useEffect, useState } from 'react'
import { Trash2, Euro } from 'lucide-react'
import { api } from '../../lib/api'
import { useSession } from '../../lib/session'
import { todayStr } from '../../lib/format'
import type { Expense, ExpenseCategory } from '../../lib/types'
import { Sheet, Field, Input, Segmented, PersonPicker, Button, intenta, confirmar, toast } from '../../ui'
import { CatChips } from './common'
import { parseImporte, importeTexto } from './lib'

type Tipo = 'gasto' | 'ajuste'
type Signo = 'menos' | 'mas'

/** Alta y edición de un gasto o un ajuste. `gasto` null = nuevo. */
export function GastoSheet({ open, onClose, gasto, cats, defaultDate }: {
  open: boolean; onClose: () => void; gasto: Expense | null; cats: ExpenseCategory[]; defaultDate?: string
}) {
  const s = useSession()
  const [tipo, setTipo] = useState<Tipo>('gasto')
  const [signo, setSigno] = useState<Signo>('menos')
  const [importe, setImporte] = useState('')
  const [desc, setDesc] = useState('')
  const [cat, setCat] = useState<string | null>(null)
  const [date, setDate] = useState(todayStr())
  const [paidBy, setPaidBy] = useState<string | null>(s.uid)
  const [split, setSplit] = useState<Expense['split']>('compartido')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setTipo(gasto?.is_adjustment ? 'ajuste' : 'gasto')
    setSigno(gasto && gasto.amount > 0 && gasto.is_adjustment ? 'mas' : 'menos')
    setImporte(importeTexto(gasto?.amount))
    setDesc(gasto?.description ?? '')
    setCat(gasto ? gasto.category_id : null)
    setDate(gasto?.date ?? defaultDate ?? todayStr())
    setPaidBy(gasto ? gasto.paid_by : s.uid)
    setSplit(gasto?.split ?? 'compartido')
  }, [open, gasto, defaultDate, s.uid])

  const n = parseImporte(importe)
  const valido = n != null && n !== 0 && desc.trim().length > 0 && !!date
  const amount = n == null ? 0 : tipo === 'ajuste' ? (signo === 'menos' ? -Math.abs(n) : Math.abs(n)) : Math.abs(n)

  async function guardar() {
    if (!valido) { toast(n == null || n === 0 ? 'Pon un importe' : 'Pon un concepto', 'error'); return }
    setBusy(true)
    const row = { amount, description: desc.trim(), category_id: cat, date, paid_by: paidBy, split, is_adjustment: tipo === 'ajuste' }
    const ok = await intenta(async () => { if (gasto) await api.update('expenses', gasto.id, row); else await api.insert('expenses', row); return true }, gasto ? 'Gasto guardado' : tipo === 'ajuste' ? 'Ajuste añadido' : 'Gasto añadido')
    setBusy(false)
    if (ok) onClose()
  }
  async function borrar() {
    if (!gasto) return
    if (!(await confirmar('¿Borrar este gasto?', { danger: true, detail: `${desc} · ${importe} €` }))) return
    const ok = await intenta(async () => { await api.remove('expenses', gasto.id); return true }, 'Gasto borrado')
    if (ok) onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={gasto ? (gasto.is_adjustment ? 'Ajuste' : 'Gasto') : tipo === 'ajuste' ? 'Nuevo ajuste' : 'Nuevo gasto'}
      footer={<>
        {gasto && <Button variant="ghost" icon={Trash2} onClick={borrar}>Borrar</Button>}
        <span className="grow" />
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button variant="primary" onClick={guardar} loading={busy} disabled={!valido}>Guardar</Button>
      </>}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); guardar() }}>
        <Segmented value={tipo} onChange={setTipo} options={[{ value: 'gasto', label: 'Gasto' }, { value: 'ajuste', label: 'Ajuste' }]} />
        {tipo === 'ajuste' && (
          <Field label="Sentido">
            <Segmented value={signo} onChange={setSigno} options={[{ value: 'menos', label: 'Devolución (−)' }, { value: 'mas', label: 'Cargo de más (+)' }]} />
          </Field>
        )}
        <Field label="Importe">
          <div className="din-amount-input">
            {tipo === 'ajuste' && <span className={`din-sign ${signo === 'menos' ? 'neg' : ''}`}>{signo === 'menos' ? '−' : '+'}</span>}
            <Input icon={Euro} inputMode="decimal" placeholder="0,00" value={importe} onChange={(e) => setImporte(e.target.value)} autoFocus={!gasto} />
          </div>
        </Field>
        <Field label="Concepto">
          <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={tipo === 'ajuste' ? 'Devolución de…' : 'Mercadona, cena, regalo…'} />
        </Field>
        <Field label="Categoría">
          <CatChips cats={cats} value={cat} onChange={setCat} allowNone />
        </Field>
        <div className="form-grid">
          <Field label="Fecha"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Reparto">
            <Segmented value={split} onChange={setSplit} options={[{ value: 'compartido', label: 'Compartido' }, { value: 'personal', label: 'Personal' }]} />
          </Field>
        </div>
        <Field label={tipo === 'ajuste' && signo === 'menos' ? 'Quién lo recibe' : 'Quién pagó'}>
          <PersonPicker value={paidBy} onChange={setPaidBy} allowBoth={false} />
        </Field>
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
