import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import { useSession } from '../../lib/session'
import type { Memory } from '../../lib/types'
import { todayStr } from '../../lib/format'
import { Sheet, Button, Field, Input, Textarea, Chip, Stars, intenta, toast } from '../../ui'
import { CATEGORIAS } from './shared'

/** Alta y edición de planes (kind 'propuesta') y recuerdos (kind 'recuerdo'). */
export function MemoryForm({ open, onClose, kind, item, onSaved }: {
  open: boolean; onClose: () => void; kind: Memory['kind']; item?: Memory; onSaved?: (id: string, nuevo: boolean) => void
}) {
  const s = useSession()
  const esPlan = (item?.kind ?? kind) === 'propuesta'
  const vacio = () => ({
    title: item?.title ?? '', description: item?.description ?? '', date: item?.date ?? (esPlan ? '' : todayStr()), location: item?.location ?? '',
    category: item?.category ?? '', cost: item?.cost != null ? String(item.cost) : '', url: item?.url ?? '', rating: item?.rating ?? null,
  })
  const [f, setF] = useState(vacio)
  const [saving, setSaving] = useState(false)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) setF(vacio()) }, [open, item?.id])

  async function guardar() {
    const title = f.title.trim()
    if (!title) { toast('Ponle un título', 'error'); return }
    const coste = f.cost.trim() ? Number(f.cost.replace(',', '.')) : null
    if (coste != null && Number.isNaN(coste)) { toast('El coste no es un número', 'error'); return }
    let url = f.url.trim()
    if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url
    const row: Partial<Memory> = {
      title, description: f.description.trim() || null, date: f.date || null, location: f.location.trim() || null,
      category: f.category || null, cost: coste, url: url || null, ...(esPlan ? {} : { rating: f.rating }),
    }
    setSaving(true)
    const r = await intenta(() => item
      ? api.update('memories', item.id, row)
      : api.insert('memories', { ...row, kind, status: kind === 'propuesta' ? 'pendiente' : 'hecha' }))
    setSaving(false)
    if (!r) return
    toast(item ? 'Guardado' : esPlan ? (s.partner ? `Plan propuesto a ${s.partner.display_name}` : 'Plan guardado') : 'Recuerdo guardado')
    onClose()
    onSaved?.(r.id, !item)
  }

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))

  return (
    <Sheet open={open} onClose={onClose}
      title={item ? (esPlan ? 'Editar plan' : 'Editar recuerdo') : esPlan ? 'Proponer un plan' : 'Nuevo recuerdo'}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={saving} onClick={guardar}>{item ? 'Guardar' : esPlan ? 'Proponer' : 'Guardar'}</Button></>}>
      <Field label={esPlan ? '¿Qué os apetece?' : '¿Qué hicisteis?'}>
        <Input autoFocus value={f.title} onChange={(e) => set('title', e.target.value)} placeholder={esPlan ? 'Escapada a Albarracín' : 'Cena en el Sobrino de Botín'} />
      </Field>
      <Field label="Categoría">
        <div className="oc-cats">
          {CATEGORIAS.map((c) => <Chip key={c.id} on={f.category === c.id} color={c.color} onClick={() => set('category', f.category === c.id ? '' : c.id)}>{c.emoji} {c.id}</Chip>)}
        </div>
      </Field>
      <div className="form-grid">
        <Field label={esPlan ? 'Fecha propuesta' : 'Fecha'}><Input type="date" value={f.date} onChange={(e) => set('date', e.target.value)} /></Field>
        <Field label="Lugar"><Input value={f.location} onChange={(e) => set('location', e.target.value)} placeholder="Dónde" /></Field>
        <Field label={esPlan ? 'Coste estimado (€)' : 'Coste (€)'}><Input inputMode="decimal" value={f.cost} onChange={(e) => set('cost', e.target.value)} placeholder="0" /></Field>
        <Field label="Enlace"><Input type="url" value={f.url} onChange={(e) => set('url', e.target.value)} placeholder="Web, reserva, entradas…" /></Field>
      </div>
      {!esPlan && <Field label="Valoración"><Stars value={f.rating} onChange={(v) => set('rating', f.rating === v ? null : v)} size={26} /></Field>}
      <Field label={esPlan ? 'Detalles' : 'Cómo fue'}>
        <Textarea rows={esPlan ? 3 : 6} value={f.description} onChange={(e) => set('description', e.target.value)}
          placeholder={esPlan ? 'Lo que haya que saber' : 'Lo que no queréis olvidar'} />
      </Field>
      {!item && <p className="tiny faint">Las fotos, después de guardar.</p>}
    </Sheet>
  )
}
