import { useEffect, useState } from 'react'
import { Palette, User, Home, Copy, Film, Sparkles, Sun, Moon, MonitorSmartphone, Check, Briefcase } from 'lucide-react'
import { useSession } from '../lib/session'
import { api } from '../lib/api'
import { Page, Card, Field, Input, Segmented, Button, Switch, Progress, toast, intenta, confirmar } from '../ui'

export const PALETTES = [
  { id: 'indigo', name: 'Índigo', desc: 'Índigo y azul cielo, limpia y actual', light: ['#f6f7fb', '#4f46e5', '#0ea5e9', '#11131c'], dark: ['#0b0c12', '#8b87ff', '#38bdf8', '#eceef6'] },
  { id: 'salvia', name: 'Salvia', desc: 'Verde salvia y terracota, cálida y tranquila', light: ['#f4f3ee', '#4b7a5a', '#d0805a', '#1d2a22'], dark: ['#121714', '#7fb08d', '#e29a75', '#e9efe9'] },
  { id: 'oceano', name: 'Océano', desc: 'Azul petróleo con un toque mandarina', light: ['#f1f5f8', '#1d6e8c', '#ef9f4f', '#0f2230'], dark: ['#0c141b', '#5db3d3', '#f3b06b', '#e6eef4'] },
  { id: 'terracota', name: 'Terracota', desc: 'Arcilla mediterránea y verde agua', light: ['#f8f3ee', '#b0533a', '#3a7d72', '#2b1d17'], dark: ['#17110e', '#e0876c', '#6cb5a8', '#f3e9e3'] },
  { id: 'lavanda', name: 'Lavanda', desc: 'Violeta suave y rosa, alegre', light: ['#f6f4fb', '#6a56c9', '#e0779f', '#1f1a33'], dark: ['#121019', '#a796f0', '#ef9bbb', '#ece9f6'] },
  { id: 'medianoche', name: 'Medianoche', desc: 'Azul noche y ámbar, elegante', light: ['#f3f4f7', '#1f2b4d', '#d99a2b', '#141a2c'], dark: ['#0b0e17', '#e5aa45', '#7f9cf5', '#e9ecf5'] },
]
const COLORS = ['#2563eb', '#db2777', '#059669', '#d97706', '#7c3aed', '#dc2626', '#0891b2', '#4b5563']
const EMOJIS = ['🙂', '😎', '🧔', '👩', '👨', '👱‍♀️', '🧑‍🦱', '🦊', '🐻', '🐱', '🌻', '⚡']

export default function Ajustes() {
  const s = useSession()
  const me = s.me!
  const [name, setName] = useState(me.display_name)
  const [hhName, setHhName] = useState(s.household?.name ?? '')
  const [tmdb, setTmdb] = useState(s.household?.tmdb_api_key ?? '')
  const year = new Date().getFullYear()
  const [vac, setVac] = useState<{ y: number; total: string; carry: string }[]>([])

  useEffect(() => {
    api.list('vacation_allowances', { where: [['user_id', 'eq', s.uid]] }).then((rows) => {
      setVac([year, year + 1].map((y) => { const r = rows.find((x) => x.year === y); return { y, total: String(r?.days_total ?? 23), carry: String(r?.carry_over ?? 0) } }))
    })
  }, [s.uid, year])

  const [used, setUsed] = useState<number | null>(null)
  useEffect(() => { api.list('attachments').then((r) => setUsed(r.reduce((a, x) => a + Number(x.size_bytes ?? 0), 0))).catch(() => {}) }, [])
  const upd = (patch: Parameters<typeof s.updateMe>[0]) => intenta(() => s.updateMe(patch))
  const isDark = document.documentElement.dataset.mode === 'dark'

  return (
    <Page title="Ajustes" subtitle="Tu perfil, el aspecto de la app y el hogar">
      <Card title="Aspecto" icon={Palette}>
        <div className="stack">
          <div className="palette-grid">
            {PALETTES.map((p) => {
              const c = isDark ? p.dark : p.light
              const on = me.palette === p.id
              return (
                <button key={p.id} className={`palette-card ${on ? 'on' : ''}`} onClick={() => upd({ palette: p.id })}>
                  <div className="palette-preview" style={{ background: c[0] }}>
                    <div style={{ background: c[1], width: '58%', height: 12, borderRadius: 6 }} />
                    <div style={{ display: 'flex', gap: 5 }}>
                      <span style={{ background: c[1], width: 22, height: 22, borderRadius: 7 }} />
                      <span style={{ background: c[2], width: 22, height: 22, borderRadius: 7 }} />
                      <span style={{ background: c[3], width: 22, height: 22, borderRadius: 7, opacity: .85 }} />
                    </div>
                  </div>
                  <div className="between"><b>{p.name}</b>{on && <Check size={17} style={{ color: 'var(--primary)' }} />}</div>
                  <div className="tiny muted" style={{ textAlign: 'left' }}>{p.desc}</div>
                </button>
              )
            })}
          </div>
          <Field label="Modo">
            <Segmented value={me.theme_mode} onChange={(v) => upd({ theme_mode: v })} options={[
              { value: 'auto', label: 'Automático', icon: MonitorSmartphone }, { value: 'claro', label: 'Claro', icon: Sun }, { value: 'oscuro', label: 'Oscuro', icon: Moon },
            ]} />
          </Field>
          <p className="tiny faint">La paleta es tuya: cada uno ve la app con la suya.</p>
        </div>
      </Card>

      <div className="grid-2">
        <Card title="Tu perfil" icon={User}>
          <div className="stack">
            <Field label="Nombre">
              <div className="row"><Input value={name} onChange={(e) => setName(e.target.value)} /><Button onClick={() => upd({ display_name: name.trim() || me.display_name })} disabled={name === me.display_name}>Guardar</Button></div>
            </Field>
            <Field label="Tu color en el calendario">
              <div className="row-wrap">{COLORS.map((c) => (
                <button key={c} onClick={() => upd({ color: c })} style={{ width: 30, height: 30, borderRadius: 10, border: me.color === c ? '3px solid var(--text)' : '2px solid transparent', background: c, cursor: 'pointer' }} aria-label={c} />
              ))}</div>
            </Field>
            <Field label="Tu icono">
              <div className="row-wrap">{EMOJIS.map((e) => (
                <button key={e} onClick={() => upd({ avatar_emoji: e })} className={`chip ${me.avatar_emoji === e ? 'on' : ''}`} style={{ fontSize: '1.1rem', padding: '3px 9px' }}>{e}</button>
              ))}</div>
            </Field>
          </div>
        </Card>

        <Card title="Trabajo y vacaciones" icon={Briefcase}>
          <div className="stack">
            <Field label="Festivos de tu trabajo" hint="Se descuentan solos al contar tus días de vacaciones">
              <Segmented value={me.holiday_region} onChange={(v) => upd({ holiday_region: v })} options={[{ value: 'madrid', label: 'Madrid capital' }, { value: 'guadalajara', label: 'Guadalajara capital' }]} />
            </Field>
            <Switch on={me.works_office} onChange={(v) => upd({ works_office: v })} label="Voy a la oficina algunos días" />
            {vac.map((v, i) => (
              <div key={v.y} className="form-grid">
                <Field label={`Días de vacaciones ${v.y}`}><Input type="number" min={0} step={0.5} value={v.total} onChange={(e) => setVac(vac.map((x, j) => j === i ? { ...x, total: e.target.value } : x))} /></Field>
                <Field label="Arrastrados del año anterior"><Input type="number" min={0} step={0.5} value={v.carry} onChange={(e) => setVac(vac.map((x, j) => j === i ? { ...x, carry: e.target.value } : x))} /></Field>
              </div>
            ))}
            <Button onClick={() => intenta(async () => {
              for (const v of vac) await api.upsert('vacation_allowances', { user_id: s.uid, year: v.y, days_total: Number(v.total) || 0, carry_over: Number(v.carry) || 0 }, 'user_id,year')
            }, 'Vacaciones guardadas')}>Guardar vacaciones</Button>
          </div>
        </Card>

        <Card title="El hogar" icon={Home}>
          <div className="stack">
            <Field label="Nombre del hogar">
              <div className="row"><Input value={hhName} onChange={(e) => setHhName(e.target.value)} /><Button onClick={() => intenta(async () => { await api.update('households', s.household!.id, { name: hhName }); await s.reload() }, 'Guardado')}>Guardar</Button></div>
            </Field>
            {used != null && (
              <Field label="Espacio de fotos, audios y archivos" hint="El plan gratuito da 1 GB. Las fotos se comprimen solas; un audio dura como mucho 1 minuto.">
                <div className="stack-sm">
                  <Progress value={used} max={1024 ** 3} />
                  <span className="small muted">{(used / 1024 ** 2).toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB de 1.024 MB</span>
                </div>
              </Field>
            )}
            {s.partner ? (
              <p className="small">Compartes el hogar con <b>{s.partner.display_name}</b>.</p>
            ) : (
              <Field label="Código para tu pareja" hint="Que cree su cuenta, pulse «Tengo un código» y escriba esto">
                <div className="row">
                  <span className="input" style={{ display: 'flex', alignItems: 'center', letterSpacing: '.35em', fontWeight: 800, fontSize: '1.2rem' }}>{s.household?.invite_code}</span>
                  <Button icon={Copy} onClick={() => { navigator.clipboard.writeText(s.household?.invite_code ?? ''); toast('Código copiado') }}>Copiar</Button>
                </div>
              </Field>
            )}
          </div>
        </Card>

        <Card title="Películas y series" icon={Film}>
          <div className="stack">
            <p className="small muted">Con una clave gratuita de TMDB, al añadir una película salen la carátula, la sinopsis y dónde verla en España. Sin clave, se añaden a mano.</p>
            <Field label="Clave de API de TMDB" hint="themoviedb.org → Ajustes → API (uso personal, gratis)">
              <div className="row"><Input type="password" value={tmdb} onChange={(e) => setTmdb(e.target.value)} placeholder="Pega aquí la clave" /><Button onClick={() => intenta(async () => { await api.update('households', s.household!.id, { tmdb_api_key: tmdb.trim() || null }); await s.reload() }, 'Clave guardada')}>Guardar</Button></div>
            </Field>
          </div>
        </Card>

        {s.mode === 'demo' && (
          <Card title="Modo demo" icon={Sparkles}>
            <div className="stack">
              <p className="small muted">Estás viendo datos de ejemplo guardados solo en este navegador.</p>
              <div className="row-wrap">
                <Button onClick={s.switchDemoUser}>Ver como {s.partner?.display_name}</Button>
                <Button variant="danger" onClick={async () => { if (await confirmar('¿Volver a los datos de ejemplo?', { detail: 'Se pierde lo que hayas probado.', danger: true, ok: 'Reiniciar' })) s.resetDemoData() }}>Reiniciar demo</Button>
                <Button variant="outline" onClick={s.exitDemo}>Salir del demo</Button>
              </div>
            </div>
          </Card>
        )}
      </div>
      {s.mode === 'supabase' && <div><Button variant="outline" onClick={s.signOut}>Cerrar sesión</Button></div>}
    </Page>
  )
}
