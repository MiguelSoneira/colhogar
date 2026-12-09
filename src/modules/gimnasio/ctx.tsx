// Contexto del módulo: catálogo de ejercicios (se carga una vez) y de quién son los datos que se ven.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { useList } from '../../lib/api'
import { useSession } from '../../lib/session'
import type { Exercise } from '../../lib/types'
import { Segmented, Badge } from '../../ui'
import { Eye } from 'lucide-react'
import { useHistory, type History } from './lib'

interface GymCtx {
  exercises: Exercise[]
  exMap: Map<string, Exercise>
  loadingEx: boolean
  viewUid: string
  setViewUid: (id: string) => void
  /** true si estoy viendo mis datos (se puede editar) */
  mine: boolean
}
const Ctx = createContext<GymCtx | null>(null)
const VIEW_KEY = 'gym-view'

export function GymProvider({ children }: { children: ReactNode }) {
  const s = useSession()
  const { data: exercises, loading } = useList('exercises', { order: [['name', 'asc']] })
  const exMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises])
  const [view, setView] = useState<string>(() => sessionStorage.getItem(VIEW_KEY) ?? s.uid)
  const valid = view === s.uid || (s.partner && view === s.partner.id) ? view : s.uid
  const value: GymCtx = {
    exercises, exMap, loadingEx: loading && !exercises.length,
    viewUid: valid,
    setViewUid: (id) => { sessionStorage.setItem(VIEW_KEY, id); setView(id) },
    mine: valid === s.uid,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
export const useGym = () => useContext(Ctx)!

/** Conmutador «mis datos / los de mi pareja» (los de la pareja, en lectura). */
export function PersonToggle() {
  const s = useSession()
  const g = useGym()
  if (!s.partner || !s.me) return null
  return (
    <div className="row" style={{ gap: 8 }}>
      {!g.mine && <Badge tone="info"><Eye size={12} /> Solo lectura</Badge>}
      <Segmented value={g.viewUid} onChange={g.setViewUid} options={[
        { value: s.me.id, label: <>{s.me.avatar_emoji} Yo</> },
        { value: s.partner.id, label: <>{s.partner.avatar_emoji} {s.partner.display_name}</> },
      ]} />
    </div>
  )
}

/** Historial de la persona que se está viendo, compartido por las pestañas. */
const HistCtx = createContext<{ h: History | undefined; loading: boolean; reload: () => void } | null>(null)
export function HistoryProvider({ children }: { children: ReactNode }) {
  const g = useGym()
  const { data, loading, reload } = useHistory(g.viewUid)
  // Si cambia la persona, no enseñar el historial de la otra mientras carga
  const h = data && (data.workouts[0]?.user_id ?? g.viewUid) === g.viewUid ? data : undefined
  return <HistCtx.Provider value={{ h, loading: loading || !h, reload }}>{children}</HistCtx.Provider>
}
export const useHist = () => useContext(HistCtx)!
