import { ChevronLeft, ChevronRight, PieChart, Receipt, ListOrdered, Tags } from 'lucide-react'
import { IconButton, IconTile } from '../../ui'
import { useList } from '../../lib/api'
import type { ExpenseCategory } from '../../lib/types'
import { iconOf, SIN_CAT } from './lib'

export const TABS = [
  { to: '/dinero', label: 'Resumen', icon: PieChart, end: true },
  { to: '/dinero/facturas', label: 'Facturas', icon: Receipt },
  { to: '/dinero/gastos', label: 'Gastos', icon: ListOrdered },
  { to: '/dinero/categorias', label: 'Categorías', icon: Tags },
]

export function useCats() {
  const q = useList('expense_categories', { order: [['sort', 'asc'], ['name', 'asc']] })
  const byId = new Map(q.data.map((c) => [c.id, c]))
  return { ...q, cats: q.data, byId }
}

export function catInfo(byId: Map<string, ExpenseCategory>, id: string | null | undefined) {
  const c = id ? byId.get(id) : undefined
  return c ?? { ...SIN_CAT, id: '', monthly_budget: null, is_supply: false }
}

export function CatTile({ cat, size = 38 }: { cat: { icon: string; color: string }; size?: number }) {
  return <IconTile icon={iconOf(cat.icon)} color={cat.color} size={size} />
}

/** ‹ diciembre 2026 › */
export function PeriodNav({ label, onPrev, onNext, nextDisabled }: { label: string; onPrev: () => void; onNext: () => void; nextDisabled?: boolean }) {
  return (
    <div className="din-nav">
      <IconButton icon={ChevronLeft} label="Anterior" onClick={onPrev} />
      <span className="din-nav-label">{label}</span>
      <IconButton icon={ChevronRight} label="Siguiente" onClick={onNext} disabled={nextDisabled} />
    </div>
  )
}

/** Selector de categoría en chips con icono y color */
export function CatChips({ cats, value, onChange, allowNone }: { cats: ExpenseCategory[]; value: string | null; onChange: (v: string | null) => void; allowNone?: boolean }) {
  return (
    <div className="din-catchips">
      {cats.map((c) => {
        const Ico = iconOf(c.icon)
        const on = value === c.id
        return (
          <button type="button" key={c.id} className={`din-catchip ${on ? 'on' : ''}`} style={on ? { background: c.color, borderColor: c.color } : undefined} onClick={() => onChange(c.id)}>
            <Ico size={15} style={on ? undefined : { color: c.color }} />{c.name}
          </button>
        )
      })}
      {allowNone && (
        <button type="button" className={`din-catchip ${value === null ? 'on' : ''}`} onClick={() => onChange(null)}>Sin categoría</button>
      )}
    </div>
  )
}
