// Sesión: quién soy, mi pareja, el hogar, y el modo (Supabase o demo).
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { api, setBackend } from './api'
import { hasSupabase, sb, supabaseBackend } from './backend-supabase'
import { demoBackend, resetDemo } from './backend-demo'
import { DEMO_ME, DEMO_PARTNER } from '../demo/ids'
import type { Household, Profile } from './types'

export interface SessionCtx {
  mode: 'supabase' | 'demo'
  ready: boolean
  authed: boolean
  me: Profile | null
  partner: Profile | null
  profiles: Profile[]
  household: Household | null
  /** id del usuario actual ('' si no hay sesión) */
  uid: string
  person: (id: string | null | undefined) => Profile | undefined
  /** nombre de la persona, o «Los dos» si es null */
  name: (id: string | null | undefined) => string
  color: (id: string | null | undefined) => string
  reload: () => Promise<void>
  updateMe: (patch: Partial<Profile>) => Promise<void>
  signOut: () => Promise<void>
  enterDemo: () => void
  exitDemo: () => void
  switchDemoUser: () => void
  resetDemoData: () => void
}

const Ctx = createContext<SessionCtx | null>(null)
export const useSession = () => {
  const c = useContext(Ctx)
  if (!c) throw new Error('Sin SessionProvider')
  return c
}

const DEMO_FLAG = 'colhogar-mode'
const DEMO_USER = 'colhogar-demo-user'
export const SHARED_COLOR = '#8b5cf6'

let exLoading = false

export function SessionProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<'supabase' | 'demo'>(() => {
    if (new URLSearchParams(location.search).has('demo')) localStorage.setItem(DEMO_FLAG, 'demo')
    return !hasSupabase || localStorage.getItem(DEMO_FLAG) === 'demo' ? 'demo' : 'supabase'
  })
  const [demoUser, setDemoUser] = useState(() => localStorage.getItem(DEMO_USER) || DEMO_ME)
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [household, setHousehold] = useState<Household | null>(null)

  const uid = mode === 'demo' ? demoUser : session?.user.id ?? ''

  // Backend según el modo
  useMemo(() => {
    if (mode === 'demo') setBackend(demoBackend(() => localStorage.getItem(DEMO_USER) || DEMO_ME))
    else setBackend(supabaseBackend(() => profiles.find((p) => p.id === uid)?.household_id ?? null))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, uid, profiles.length])

  useEffect(() => {
    if (mode !== 'supabase') return
    sb().auth.getSession().then(({ data }) => { setSession(data.session); if (!data.session) setReady(true) })
    const { data } = sb().auth.onAuthStateChange((_e, s) => { setSession(s); if (!s) { setProfiles([]); setHousehold(null); setReady(true) } })
    return () => data.subscription.unsubscribe()
  }, [mode])

  const reload = useCallback(async () => {
    if (!uid) return
    const profs = await api.list('profiles')
    const mine = profs.find((p) => p.id === uid)
    const hh = mine?.household_id ? (await api.list('households'))[0] ?? null : null
    setProfiles(profs.filter((p) => p.id === uid || (mine?.household_id && p.household_id === mine.household_id)))
    setHousehold(hh)
    setReady(true)
  }, [uid])

  useEffect(() => { if (uid) reload() }, [uid, reload])

  // En demo, carga el catálogo de ejercicios la primera vez
  useEffect(() => {
    if (mode !== 'demo' || exLoading) return
    exLoading = true
    api.list('exercises', { limit: 1 }).then(async (r) => {
      if (r.length) return
      const res = await fetch(import.meta.env.BASE_URL + 'data/ejercicios.json')
      const rows = (await res.json()) as Record<string, unknown>[]
      await api.insertMany('exercises', rows.map((x) => ({ ...x, id: 'ex-' + x.wger_id, household_id: null, source: 'wger' })) as never)
    }).catch(() => {})
  }, [mode])

  const me = profiles.find((p) => p.id === uid) ?? null
  const partner = profiles.find((p) => p.id !== uid) ?? null

  const value: SessionCtx = {
    mode, ready, uid,
    authed: mode === 'demo' || !!session,
    me, partner, profiles, household,
    person: (id) => profiles.find((p) => p.id === id),
    name: (id) => (id ? profiles.find((p) => p.id === id)?.display_name ?? '—' : 'Los dos'),
    color: (id) => (id ? profiles.find((p) => p.id === id)?.color ?? '#94a3b8' : SHARED_COLOR),
    reload,
    updateMe: async (patch) => { if (!uid) return; await api.update('profiles', uid, patch); await reload() },
    signOut: async () => {
      if (mode === 'demo') { localStorage.removeItem(DEMO_FLAG); setMode(hasSupabase ? 'supabase' : 'demo'); location.href = import.meta.env.BASE_URL; return }
      await sb().auth.signOut()
    },
    enterDemo: () => { localStorage.setItem(DEMO_FLAG, 'demo'); setMode('demo'); setReady(false) },
    exitDemo: () => { localStorage.removeItem(DEMO_FLAG); location.href = import.meta.env.BASE_URL },
    switchDemoUser: () => {
      const next = demoUser === DEMO_ME ? DEMO_PARTNER : DEMO_ME
      localStorage.setItem(DEMO_USER, next); setDemoUser(next)
    },
    resetDemoData: () => { resetDemo(); location.reload() },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
