import { useEffect, useState } from 'react'
import { Trash2, Euro, Paperclip } from 'lucide-react'
import { useSession } from '../../lib/session'
import { todayStr, addDaysStr } from '../../lib/format'
import type { Bill, ExpenseCategory } from '../../lib/types'
import { Sheet, Field, Input, Textarea, Select, Switch, PersonPicker, Button, Attachments, intenta, confirmar, toast } from '../../ui'
import { CatChips } from './common'
import { parseImporte, importeTexto, unidadSugerida, UNIDADES, saveBill, deleteBill } from './lib'

/** Alta y edición de una factura de casa. Al guardar, su gasto vinculado queda al día. */
export function FacturaSheet({ open, onClose, bill, cats, defaultCat }: {
  open: boolean; onClose: () => void; bill: Bill | null; cats: ExpenseCategory[]; defaultCat?: string | null
}) {
  const s = useSession()
  const supplies = cats.filter((c) => c.is_supply || c.id === bill?.category_id)
  const [id, setId] = useState<string | null>(null)
  const [cat, setCat] = useState<string | null>(null)
  const [supplier, setSupplier] = useState('')
  const [concept, setConcept] = useState('')
  const [importe, setImporte] = useState('')
  const [issue, setIssue] = useState(todayStr())
  const [pStart, setPStart] = useState('')
  const [pEnd, setPEnd] = useState('')
  const [cons, setCons] = useState('')
  const [unit, setUnit] = useState('')
  const [due, setDue] = useState('')
  const [paid, setPaid] = useState(true)
  const [paidBy, setPaidBy] = useState<string | null>(s.uid)
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setId(bill?.id ?? null)
    const c = bill ? bill.category_id : defaultCat ?? null
    setCat(c)
    setSupplier(bill?.supplier ?? '')
    setConcept(bill?.concept ?? '')
    setImporte(bill ? importeTexto(bill.amount) : '')
    setIssue(bill?.issue_date ?? todayStr())
    setPStart(bill?.period_start ?? '')
    setPEnd(bill?.period_end ?? '')
    setCons(bill?.consumption != null ? String(bill.consumption).replace('.', ',') : '')
    setUnit(bill ? bill.consumption_unit ?? '' : unidadSugerida(cats.find((x) => x.id === c)?.name))
    setDue(bill?.due_date ?? '')
    setPaid(bill?.paid ?? true)
    setPaidBy(bill ? bill.paid_by : s.uid)
    setNotes(bill?.notes ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, bill])

  function elegirCat(v: string | null) {
    const prevSug = unidadSugerida(cats.find((x) => x.id === cat)?.name)
    setCat(v)
    if (!unit || unit === prevSug) setUnit(unidadSugerida(cats.find((x) => x.id === v)?.name))
  }

  const n = parseImporte(importe)
  const consN = cons.trim() ? parseImporte(cons) : null
  const valido = n != null && n !== 0 && !!issue && !!cat && (!cons.trim() || consN != null)
  const precio = n != null && consN ? n / consN : null

  async function guardar() {
    if (!valido) { toast(!cat ? 'Elige el suministro' : 'Revisa el importe y la fecha', 'error'); return }
    if (pStart && pEnd && pEnd < pStart) { toast('El periodo termina antes de empezar', 'error'); return }
    setBusy(true)
    const patch: Partial<Bill> = {
      category_id: cat, supplier: supplier.trim() || null, concept: concept.trim() || null, amount: n!,
      issue_date: issue, period_start: pStart || null, period_end: pEnd || null, due_date: due || null,
      consumption: consN, consumption_unit: consN != null ? unit || null : null, paid, paid_by: paidBy, notes: notes.trim() || null,
    }
    const nuevo = !id
    const saved = await intenta(() => saveBill(id, patch, cats), nuevo ? 'Factura guardada: ya puedes adjuntarla' : 'Factura guardada')
    setBusy(false)
    if (!saved) return
    if (nuevo) setId(saved.id) // se queda abierta para adjuntar el PDF o la foto
    else onClose()
  }
  async function borrar() {
    if (!id) return
    if (!(await confirmar('¿Borrar esta factura?', { danger: true, detail: 'También se borran su gasto y sus adjuntos.' }))) return
    const ok = await intenta(async () => { await deleteBill(id); return true }, 'Factura borrada')
    if (ok) onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={id ? 'Factura' : 'Nueva factura'} wide
      footer={<>
        {id && <Button variant="ghost" icon={Trash2} onClick={borrar}>Borrar</Button>}
        <span className="grow" />
        <Button variant="ghost" onClick={onClose}>{id && !bill ? 'Cerrar' : 'Cancelar'}</Button>
        <Button variant="primary" onClick={guardar} loading={busy} disabled={!valido}>Guardar</Button>
      </>}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); guardar() }}>
        <Field label="Suministro">
          <CatChips cats={supplies} value={cat} onChange={elegirCat} />
        </Field>
        <div className="form-grid">
          <Field label="Proveedor"><Input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Iberdrola, Canal…" /></Field>
          <Field label="Concepto"><Input value={concept} onChange={(e) => setConcept(e.target.value)} placeholder="Factura de noviembre" /></Field>
          <Field label="Importe"><Input icon={Euro} inputMode="decimal" placeholder="0,00" value={importe} onChange={(e) => setImporte(e.target.value)} /></Field>
          <Field label="Fecha de factura"><Input type="date" value={issue} onChange={(e) => setIssue(e.target.value)} /></Field>
          <Field label="Periodo desde"><Input type="date" value={pStart} onChange={(e) => setPStart(e.target.value)} /></Field>
          <Field label="Periodo hasta"><Input type="date" value={pEnd} min={pStart || undefined} onChange={(e) => setPEnd(e.target.value)} /></Field>
          <Field label="Consumo" hint={precio != null && unit ? `${precio.toLocaleString('es-ES', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} €/${unit}` : undefined}>
            <Input inputMode="decimal" placeholder="—" value={cons} onChange={(e) => setCons(e.target.value)} />
          </Field>
          <Field label="Unidad">
            <Select value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="Sin unidad" options={UNIDADES.map((u) => ({ value: u, label: u }))} />
          </Field>
          <Field label="Vencimiento">
            <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
          <Field label="Estado">
            <div className="din-switch-cell"><Switch on={paid} onChange={setPaid} label={paid ? 'Pagada' : 'Sin pagar'} /></div>
          </Field>
        </div>
        {!due && !paid && (
          <div className="row-wrap">
            <span className="tiny muted">Vence en</span>
            {[7, 15, 30].map((d) => <button type="button" key={d} className="chip" onClick={() => setDue(addDaysStr(issue || todayStr(), d))}>{d} días</button>)}
          </div>
        )}
        <Field label={paid ? 'Quién la pagó' : 'Quién la paga'}>
          <PersonPicker value={paidBy} onChange={setPaidBy} />
        </Field>
        <Field label="Notas"><Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <Field label="Factura en PDF o foto">
          {id ? <Attachments entityType="factura" entityId={id} allow={['archivo', 'foto']} />
            : <div className="din-attach-wait"><Paperclip size={16} />Guarda la factura para adjuntar el PDF o la foto.</div>}
        </Field>
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
