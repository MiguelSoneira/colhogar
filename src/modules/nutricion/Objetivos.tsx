// /salud/objetivos — perfil y objetivo diario, con el cálculo paso a paso
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { UserRound, Target, Scale } from 'lucide-react'
import { addWeeks } from 'date-fns'
import { api, useLoad } from '../../lib/api'
import { useSession } from '../../lib/session'
import { fechaA, toDateStr } from '../../lib/format'
import type { HealthProfile } from '../../lib/types'
import { Card, Button, Field, Input, Select, Segmented, Loading, Empty, intenta } from '../../ui'
import { ACTIVIDAD, KCAL_KG, MINIMO, objetivoDiario } from './objetivo'
import { PersonaToggle } from './comun'
import { kg, n0, n1, pesoDe, usePersona, f } from './util'

type Form = {
  sex: '' | 'hombre' | 'mujer'; birth_date: string; height_cm: string; activity_level: HealthProfile['activity_level']; goal: HealthProfile['goal']
  goal_rate_kg_week: string; target_weight: string; protein_g_per_kg: string; fat_pct: string; kcal_override: string
}
const vacio: Form = { sex: '', birth_date: '', height_cm: '', activity_level: 'moderado', goal: 'mantener', goal_rate_kg_week: '0.5', target_weight: '', protein_g_per_kg: '1.8', fat_pct: '30', kcal_override: '' }
const numOrNull = (x: string) => (x.trim() === '' ? null : Number(x.replace(',', '.')))

export default function Objetivos() {
  const s = useSession()
  const { uid, setUid, mia } = usePersona()
  const { data, loading } = useLoad(async () => {
    const [p, peso] = await Promise.all([api.list('health_profiles', { where: [['user_id', 'eq', uid]] }), pesoDe(uid)])
    return { perfil: p[0] ?? null, peso }
  }, [uid], ['health_profiles', 'body_metrics'])
  const [v, setV] = useState<Form>(vacio)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const p = data?.perfil
    setV(p ? {
      sex: p.sex ?? '', birth_date: p.birth_date ?? '', height_cm: p.height_cm ? String(p.height_cm) : '', activity_level: p.activity_level, goal: p.goal,
      goal_rate_kg_week: String(p.goal_rate_kg_week), target_weight: p.target_weight ? String(p.target_weight) : '', protein_g_per_kg: String(p.protein_g_per_kg),
      fat_pct: String(p.fat_pct), kcal_override: p.kcal_override ? String(p.kcal_override) : '',
    } : vacio)
  }, [data?.perfil])

  // El cálculo se ve en vivo con lo que hay en el formulario
  const perfil: HealthProfile = {
    user_id: uid, household_id: '', sex: v.sex || null, birth_date: v.birth_date || null, height_cm: numOrNull(v.height_cm), activity_level: v.activity_level, goal: v.goal,
    goal_rate_kg_week: numOrNull(v.goal_rate_kg_week) ?? 0, target_weight: numOrNull(v.target_weight), kcal_override: numOrNull(v.kcal_override),
    protein_g_per_kg: numOrNull(v.protein_g_per_kg) ?? 1.8, fat_pct: numOrNull(v.fat_pct) ?? 30,
  }
  const peso = data?.peso ?? null
  const o = objetivoDiario(perfil, peso?.kg)
  const set = <K extends keyof Form>(k: K) => (x: Form[K]) => setV({ ...v, [k]: x })
  const antes = data?.perfil
  const cambiado = !antes || (Object.keys(perfil) as (keyof HealthProfile)[]).some((k) => k !== 'household_id' && k !== 'user_id' && (perfil[k] ?? null) !== (antes[k] ?? null))

  async function guardar() {
    setBusy(true)
    const { household_id: _h, ...row } = perfil
    await intenta(() => api.upsert('health_profiles', row, 'user_id'), 'Perfil guardado')
    setBusy(false)
  }

  if (loading && !data) return <Loading />
  const llegada = peso && perfil.target_weight && perfil.goal !== 'mantener' && perfil.goal_rate_kg_week > 0 && (perfil.goal === 'perder' ? peso.kg > perfil.target_weight : peso.kg < perfil.target_weight)
    ? toDateStr(addWeeks(new Date(), Math.ceil(Math.abs(peso.kg - perfil.target_weight) / perfil.goal_rate_kg_week))) : null
  const pesoTxt = peso ? kg(peso.kg) : '—'

  return (
    <div className="stack-lg">
      <div className="nut-toolbar"><PersonaToggle uid={uid} onChange={setUid} /></div>
      {!mia && !data?.perfil ? (
        <Empty icon={UserRound} title={`${s.name(uid)} aún no ha puesto su objetivo`} />
      ) : (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <Card title={mia ? 'Tus datos' : `Datos de ${s.name(uid)}`} icon={UserRound}>
            <fieldset disabled={!mia} style={{ border: 'none', padding: 0, margin: 0 }} className="stack">
              <div className="form-grid">
                <Field label="Sexo" full>
                  <Segmented value={v.sex || ('' as Form['sex'])} onChange={set('sex')} options={[{ value: 'hombre', label: 'Hombre' }, { value: 'mujer', label: 'Mujer' }]} />
                </Field>
                <Field label="Nacimiento"><Input type="date" value={v.birth_date} onChange={(e) => set('birth_date')(e.target.value)} /></Field>
                <Field label="Altura (cm)"><Input type="number" inputMode="numeric" value={v.height_cm} onChange={(e) => set('height_cm')(e.target.value)} placeholder="175" /></Field>
                <Field label="Actividad" full hint={ACTIVIDAD[v.activity_level].desc}>
                  <Select value={v.activity_level} onChange={(e) => set('activity_level')(e.target.value as Form['activity_level'])}
                    options={Object.entries(ACTIVIDAD).map(([k, a]) => ({ value: k, label: `${a.label} · ×${n1(a.factor)}` }))} />
                </Field>
                <Field label="Objetivo" full>
                  <Segmented value={v.goal} onChange={set('goal')} options={[{ value: 'perder', label: 'Perder' }, { value: 'mantener', label: 'Mantener' }, { value: 'ganar', label: 'Ganar' }]} />
                </Field>
                {v.goal !== 'mantener' && (
                  <Field label="Ritmo (kg por semana)">
                    <Select value={v.goal_rate_kg_week} onChange={(e) => set('goal_rate_kg_week')(e.target.value)}
                      options={['0.25', '0.5', '0.75', '1'].map((x) => ({ value: x, label: `${x.replace('.', ',')} kg` }))} />
                  </Field>
                )}
                <Field label="Peso objetivo (kg)"><Input type="number" inputMode="decimal" step="0.5" value={v.target_weight} onChange={(e) => set('target_weight')(e.target.value)} placeholder="Opcional" /></Field>
                <Field label="Proteína (g por kg)" hint="Entre 1,4 y 2,2"><Input type="number" inputMode="decimal" step="0.1" value={v.protein_g_per_kg} onChange={(e) => set('protein_g_per_kg')(e.target.value)} /></Field>
                <Field label="Grasa (% de kcal)" hint="Entre 20 y 35 %"><Input type="number" inputMode="numeric" value={v.fat_pct} onChange={(e) => set('fat_pct')(e.target.value)} /></Field>
                <Field label="Kcal a mano" full hint="Si lo rellenas, manda sobre el cálculo"><Input type="number" inputMode="numeric" value={v.kcal_override} onChange={(e) => set('kcal_override')(e.target.value)} placeholder="Opcional" /></Field>
              </div>
              {mia && <div className="row"><span className="grow" /><Button variant="primary" onClick={guardar} loading={busy} disabled={!cambiado}>Guardar</Button></div>}
            </fieldset>
          </Card>

          <Card title={mia ? 'Tu objetivo diario' : `Objetivo de ${s.name(uid)}`} icon={Target}>
            {o.kcal == null ? (
              <Empty icon={Target} title="Falta algún dato" text={`Para calcularlo hace falta: ${o.faltan.join(', ')}.`}
                action={o.faltan.includes('peso') && mia ? <Link to="/salud/cuerpo"><Button icon={Scale}>Apuntar peso</Button></Link> : undefined} />
            ) : (
              <div className="stack-lg">
                <div className="stack-sm">
                  <div className="row" style={{ alignItems: 'baseline', gap: 8 }}><span className="nut-big">{n0(o.kcal)}</span><span className="muted">kcal al día</span></div>
                  <div className="nut-macro-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
                    <div><b>{n0(o.protein)} g</b><span>Proteína</span></div>
                    <div><b>{n0(o.carbs)} g</b><span>Hidratos</span></div>
                    <div><b>{n0(o.fat)} g</b><span>Grasa</span></div>
                  </div>
                  {llegada && <span className="small muted">A este ritmo llegarías a {kg(perfil.target_weight)} hacia {f(llegada, "MMMM 'de' yyyy")}.</span>}
                </div>

                <div className="nut-steps">
                  {o.tmb != null && perfil.sex && (
                    <Paso titulo="Metabolismo basal (TMB)" fuente="Mifflin-St Jeor (Am J Clin Nutr, 1990)">
                      10 × {n1(peso!.kg)} kg + 6,25 × {n0(perfil.height_cm)} cm − 5 × {o.edad} años {perfil.sex === 'hombre' ? '+ 5' : '− 161'} = <b>{n0(o.tmb)} kcal</b>
                    </Paso>
                  )}
                  {o.gasto != null && (
                    <Paso titulo="Gasto diario" fuente="Factores de actividad de McArdle, Katch y Katch (Exercise Physiology)">
                      {n0(o.tmb)} × {n1(o.factor)} (actividad {ACTIVIDAD[perfil.activity_level].label.toLowerCase()}) = <b>{n0(o.gasto)} kcal</b>
                    </Paso>
                  )}
                  {o.gasto != null && (
                    <Paso titulo={perfil.goal === 'mantener' ? 'Mantener' : perfil.goal === 'perder' ? 'Déficit para perder' : 'Superávit para ganar'}
                      fuente={`1 kg de grasa ≈ ${KCAL_KG.toLocaleString('es-ES')} kcal (Wishnofsky, 1958) · mínimo ${n0(MINIMO.mujer)} kcal mujer / ${n0(MINIMO.hombre)} hombre (NIH, 1998)`}>
                      {perfil.goal === 'mantener' ? <>Sin ajuste = <b>{n0(o.gasto)} kcal</b></> : (
                        <>{n0(o.gasto)} {o.ajuste < 0 ? '−' : '+'} {n1(perfil.goal_rate_kg_week)} × {KCAL_KG.toLocaleString('es-ES')} / 7 = {n0(o.gasto)} {o.ajuste < 0 ? '−' : '+'} {n0(Math.abs(o.ajuste))} = <b>{n0(o.gasto + o.ajuste)} kcal</b></>
                      )}
                      {o.enMinimo && <div className="small" style={{ color: 'var(--warning)' }}>Sube al mínimo de seguridad: {n0(o.minimo)} kcal.</div>}
                    </Paso>
                  )}
                  {o.manual && (
                    <Paso titulo="Kcal a mano" fuente="Tu dato manda sobre el cálculo">
                      <b>{n0(o.kcal)} kcal</b>{o.calculadas != null && <span className="muted"> (el cálculo daría {n0(o.calculadas)})</span>}
                    </Paso>
                  )}
                  <Paso titulo="Proteína" fuente="ISSN, postura sobre proteína y ejercicio (Jäger et al., 2017): 1,4-2,0 g/kg">
                    {peso ? <>{n1(perfil.protein_g_per_kg)} g × {n1(peso.kg)} kg = <b>{n0(o.protein)} g</b> <span className="muted">({n0((o.protein ?? 0) * 4)} kcal)</span></> : 'Falta el peso'}
                  </Paso>
                  <Paso titulo="Grasa" fuente="EFSA, valores de referencia (2010): 20-35 % de la energía; 9 kcal/g (Atwater)">
                    {n0(perfil.fat_pct)} % × {n0(o.kcal)} / 9 = <b>{n0(o.fat)} g</b>
                  </Paso>
                  <Paso titulo="Hidratos" fuente="El resto de la energía; 4 kcal/g (Atwater)">
                    ({n0(o.kcal)} − {n0((o.protein ?? 0) * 4)} − {n0((o.fat ?? 0) * 9)}) / 4 = <b>{n0(o.carbs)} g</b>
                  </Paso>
                </div>
                <span className="tiny faint">Peso usado: {pesoTxt}{peso ? `, el último apuntado (${fechaA(peso.date)})` : ''}.</span>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  )
}

function Paso({ titulo, fuente, children }: { titulo: string; fuente: string; children: React.ReactNode }) {
  return (
    <div className="nut-step">
      <div>
        <div className="strong small">{titulo}</div>
        <div className="eq small">{children}</div>
        <div className="src">{fuente}</div>
      </div>
    </div>
  )
}
