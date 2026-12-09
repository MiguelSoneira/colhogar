import { useState } from 'react'
import { Mail, Lock, User, Sparkles, KeyRound, Home } from 'lucide-react'
import { sb, hasSupabase } from '../lib/backend-supabase'
import { api } from '../lib/api'
import { useSession } from '../lib/session'
import { Button, Field, Input, Segmented, intenta, toast } from '../ui'

const FEATS = ['Calendario de los dos', 'Vacaciones y festivos', 'Lista de la compra', 'Facturas y gastos', 'Coche y avisos', 'Pelis y series', 'Recuerdos', 'Gimnasio', 'Menús y calorías']

function Art() {
  return (
    <div className="auth-art">
      <div className="brand" style={{ padding: 0 }}><span className="brand-mark" style={{ background: 'rgb(255 255 255 / .2)' }}>⌂</span><span className="brand-name">ColHogar</span></div>
      <h1>Vuestra casa, vuestro tiempo y vuestros planes, en un solo sitio.</h1>
      <div className="feat">{FEATS.map((f) => <span key={f}>{f}</span>)}</div>
    </div>
  )
}

export function Login() {
  const s = useSession()
  const [mode, setMode] = useState<'entrar' | 'crear'>('entrar')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    await intenta(async () => {
      if (mode === 'entrar') {
        const r = await sb().auth.signInWithPassword({ email, password: pass })
        if (r.error) throw new Error(r.error.message === 'Invalid login credentials' ? 'Correo o contraseña incorrectos' : r.error.message)
      } else {
        const r = await sb().auth.signUp({ email, password: pass, options: { data: { display_name: name }, emailRedirectTo: location.origin + import.meta.env.BASE_URL } })
        if (r.error) throw new Error(r.error.message.includes('solo para dos') ? 'ColHogar ya tiene sus dos cuentas' : r.error.message)
        if (!r.data.session) {
          // La base confirma la cuenta sola: entramos directamente
          const s2 = await sb().auth.signInWithPassword({ email, password: pass })
          if (s2.error) setSent(true)
        }
      }
    })
    setBusy(false)
  }

  return (
    <div className="auth-wrap">
      <Art />
      <div className="auth-form">
        <div>
          <h2 style={{ fontSize: '1.6rem' }}>{mode === 'entrar' ? 'Hola de nuevo' : 'Crea tu cuenta'}</h2>
          {hasSupabase ? (
            sent ? (
              <div className="card"><h3>Mira tu correo</h3><p className="muted small" style={{ marginTop: 6 }}>Te hemos mandado un enlace a {email} para confirmar la cuenta. Ábrelo y vuelve aquí.</p></div>
            ) : (
              <form className="stack" onSubmit={submit}>
                <Segmented value={mode} onChange={setMode} options={[{ value: 'entrar', label: 'Entrar' }, { value: 'crear', label: 'Crear cuenta' }]} />
                {mode === 'crear' && <Field label="Tu nombre"><Input icon={User} value={name} onChange={(e) => setName(e.target.value)} required placeholder="Cómo te llamamos" /></Field>}
                <Field label="Correo"><Input icon={Mail} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
                <Field label="Contraseña" hint={mode === 'crear' ? 'Mínimo 8 caracteres' : undefined}><Input icon={Lock} type="password" autoComplete={mode === 'entrar' ? 'current-password' : 'new-password'} minLength={mode === 'crear' ? 8 : undefined} value={pass} onChange={(e) => setPass(e.target.value)} required /></Field>
                <Button variant="primary" size="lg" block loading={busy} type="submit">{mode === 'entrar' ? 'Entrar' : 'Crear cuenta'}</Button>
              </form>
            )
          ) : <p className="muted">Todavía no está conectada la base de datos.</p>}
          <div className="row" style={{ gap: 12 }}><hr style={{ flex: 1, border: 0, borderTop: '1px solid var(--border)' }} /><span className="tiny faint">o</span><hr style={{ flex: 1, border: 0, borderTop: '1px solid var(--border)' }} /></div>
          <Button variant="outline" icon={Sparkles} block onClick={s.enterDemo}>Probar con datos de ejemplo</Button>
        </div>
      </div>
    </div>
  )
}

export function Onboarding() {
  const s = useSession()
  const [mode, setMode] = useState<'crear' | 'unirme'>('crear')
  const [name, setName] = useState('Nuestro hogar')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  async function go() {
    setBusy(true)
    const r = await intenta(() => mode === 'crear' ? api.rpc('create_household', { p_name: name }) : api.rpc('join_household', { p_code: code }))
    setBusy(false)
    if (r) { toast(mode === 'crear' ? 'Hogar creado' : '¡Bienvenida al hogar!'); await s.reload() }
  }
  return (
    <div className="auth-wrap">
      <Art />
      <div className="auth-form">
        <div>
          <h2 style={{ fontSize: '1.6rem' }}>Hola, {s.me?.display_name}</h2>
          <p className="muted">El primero crea el hogar; el segundo se une con el código que le pase el primero.</p>
          <Segmented value={mode} onChange={setMode} options={[{ value: 'crear', label: 'Crear hogar', icon: Home }, { value: 'unirme', label: 'Tengo un código', icon: KeyRound }]} />
          {mode === 'crear'
            ? <Field label="Nombre del hogar"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
            : <Field label="Código de invitación" hint="Lo ve tu pareja en Ajustes"><Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABC123" maxLength={6} style={{ letterSpacing: '.3em', fontWeight: 700 }} /></Field>}
          <Button variant="primary" size="lg" block loading={busy} onClick={go} disabled={mode === 'unirme' && code.length < 6}>{mode === 'crear' ? 'Crear hogar' : 'Unirme'}</Button>
          <Button variant="ghost" onClick={s.signOut}>Salir</Button>
        </div>
      </div>
    </div>
  )
}
