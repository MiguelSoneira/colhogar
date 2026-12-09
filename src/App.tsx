import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { SessionProvider, useSession } from './lib/session'
import { UiProvider, Loading } from './ui'
import { Layout } from './shell/Layout'
import { Login, Onboarding } from './shell/Auth'
import Inicio from './shell/Inicio'
import Ajustes from './shell/Ajustes'
const Calendario = lazy(() => import('./modules/calendario'))
const Casa = lazy(() => import('./modules/casa'))
const Dinero = lazy(() => import('./modules/dinero'))
const Coche = lazy(() => import('./modules/coche'))
const Ocio = lazy(() => import('./modules/ocio'))
const Gimnasio = lazy(() => import('./modules/gimnasio'))
const Comidas = lazy(() => import('./modules/nutricion').then((m) => ({ default: m.Comidas })))
const Salud = lazy(() => import('./modules/nutricion').then((m) => ({ default: m.Salud })))

/** Aplica la paleta y el modo claro/oscuro elegidos. */
export function applyTheme(palette: string, mode: string) {
  const dark = mode === 'oscuro' || (mode === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.palette = palette
  document.documentElement.dataset.mode = dark ? 'dark' : 'light'
  localStorage.setItem('colhogar-theme', JSON.stringify({ palette, mode }))
  const meta = document.querySelector('meta[name=theme-color]')
  if (meta) meta.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#f4f3ee')
}

function Themed() {
  const s = useSession()
  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('colhogar-theme') || '{}') as { palette?: string; mode?: string }
    const palette = s.me?.palette ?? saved.palette ?? 'indigo'
    const mode = s.me?.theme_mode ?? saved.mode ?? 'auto'
    applyTheme(palette, mode)
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const on = () => applyTheme(palette, mode)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [s.me?.palette, s.me?.theme_mode])
  return null
}

function Gate() {
  const s = useSession()
  if (!s.authed) return <Login />
  if (!s.ready || !s.me) return <Loading />
  if (!s.me.household_id) return <Onboarding />
  return (
    <Layout>
      <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/" element={<Inicio />} />
        <Route path="/calendario/*" element={<Calendario />} />
        <Route path="/casa/*" element={<Casa />} />
        <Route path="/comidas/*" element={<Comidas />} />
        <Route path="/dinero/*" element={<Dinero />} />
        <Route path="/coche/*" element={<Coche />} />
        <Route path="/ocio/*" element={<Ocio />} />
        <Route path="/gimnasio/*" element={<Gimnasio />} />
        <Route path="/salud/*" element={<Salud />} />
        <Route path="/ajustes" element={<Ajustes />} />
        <Route path="*" element={<Inicio />} />
      </Routes>
      </Suspense>
    </Layout>
  )
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <SessionProvider>
        <UiProvider>
          <Themed />
          <Gate />
        </UiProvider>
      </SessionProvider>
    </BrowserRouter>
  )
}
