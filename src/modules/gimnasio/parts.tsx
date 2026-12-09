// Piezas comunes: miniatura de ejercicio y buscador del catálogo.
import { createElement, useMemo, useState } from 'react'
import { Search, Check, Plus } from 'lucide-react'
import type { Exercise } from '../../lib/types'
import { Sheet, Input, Chip, Button, Empty } from '../../ui'
import { useGym } from './ctx'
import { CATEGORIES, catColor, catIcon, norm } from './lib'

export function ExThumb({ ex, size = 44 }: { ex: Exercise | undefined; size?: number }) {
  const [broken, setBroken] = useState(false)
  const color = catColor(ex?.category)
  if (ex?.image_url && !broken) {
    return (
      <span className="gym-thumb img" style={{ width: size, height: size }}>
        <img src={ex.image_url} alt="" loading="lazy" onError={() => setBroken(true)} />
      </span>
    )
  }
  return (
    <span className="gym-thumb" style={{ width: size, height: size, background: `color-mix(in srgb, ${color} 15%, transparent)`, color }}>
      {createElement(catIcon(ex?.category), { size: size * 0.48 })}
    </span>
  )
}

/** Filtro en memoria del catálogo por texto (castellano e inglés). */
export function matchText(e: Exercise, q: string) {
  if (!q) return true
  const hay = norm(e.name) + ' ' + norm(e.name_en)
  return norm(q).split(/\s+/).filter(Boolean).every((w) => hay.includes(w))
}

/** Hoja para elegir uno o varios ejercicios del catálogo. */
export function ExercisePicker({ open, onClose, onPick, title = 'Añadir ejercicios', exclude = [] }: {
  open: boolean; onClose: () => void; onPick: (ids: string[]) => void; title?: string; exclude?: string[]
}) {
  const g = useGym()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string | null>(null)
  const [sel, setSel] = useState<string[]>([])
  const [limit, setLimit] = useState(60)
  const list = useMemo(() => g.exercises.filter((e) => (!cat || e.category === cat) && matchText(e, q)), [g.exercises, cat, q])
  const close = () => { setSel([]); setQ(''); setLimit(60); onClose() }
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  return (
    <Sheet open={open} onClose={close} title={title} footer={
      <>
        <Button variant="ghost" onClick={close}>Cancelar</Button>
        <Button variant="primary" icon={Plus} disabled={!sel.length} onClick={() => { onPick(sel); close() }}>
          {sel.length ? `Añadir ${sel.length}` : 'Añadir'}
        </Button>
      </>
    }>
      <Input icon={Search} placeholder="Buscar en castellano o inglés" value={q} onChange={(e) => { setQ(e.target.value); setLimit(60) }} autoFocus />
      <div className="gym-chips">
        <Chip on={!cat} onClick={() => setCat(null)}>Todos</Chip>
        {CATEGORIES.map((c) => <Chip key={c} on={cat === c} color={catColor(c)} onClick={() => setCat(cat === c ? null : c)}>{c}</Chip>)}
      </div>
      {g.loadingEx ? <p className="muted small">Cargando catálogo…</p> : !list.length ? (
        <Empty icon={Search} title="Nada con ese nombre" text="Prueba en inglés o quita el filtro." />
      ) : (
        <div className="list">
          {list.slice(0, limit).map((e) => {
            const on = sel.includes(e.id)
            const used = exclude.includes(e.id)
            return (
              <div key={e.id} className={`list-item clickable gym-pick ${on ? 'on' : ''}`} onClick={() => toggle(e.id)}>
                <ExThumb ex={e} size={40} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="strong ellipsis">{e.name}</div>
                  <div className="tiny muted ellipsis">{[e.category, ...e.muscles].filter(Boolean).join(' · ')}{used ? ' · ya está' : ''}</div>
                </div>
                <span className={`gym-check ${on ? 'on' : ''}`}>{on && <Check size={15} />}</span>
              </div>
            )
          })}
          {list.length > limit && <Button variant="ghost" block onClick={() => setLimit(limit + 60)}>Ver más ({list.length - limit})</Button>}
        </div>
      )}
    </Sheet>
  )
}
