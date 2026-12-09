// /comidas/falta — qué falta comprar para el menú
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ShoppingCart, CheckCircle2, Plus, CalendarDays, PackageCheck } from 'lucide-react'
import { api, useLoad } from '../../lib/api'
import { addDaysStr, todayStr } from '../../lib/format'
import { Button, IconButton, Card, Segmented, Field, Input, Loading, Empty, Badge, Stat } from '../../ui'
import { cantidad, faltaEnRango } from './calculo'
import { cargarDatos, anadirFaltas } from './acciones'
import { f, lunesDe } from './util'

type Rango = 'semana' | 'siguiente' | '14' | 'otro'

export default function Falta() {
  const hoy = todayStr()
  const [rango, setRango] = useState<Rango>('semana')
  const [ini2, setIni2] = useState(hoy)
  const [fin2, setFin2] = useState(addDaysStr(hoy, 6))
  const lunes = lunesDe(hoy)
  const [ini, fin] =
    rango === 'semana' ? [hoy, addDaysStr(lunes, 6)]
      : rango === 'siguiente' ? [addDaysStr(lunes, 7), addDaysStr(lunes, 13)]
        : rango === '14' ? [hoy, addDaysStr(hoy, 13)]
          : [ini2 < hoy ? hoy : ini2, fin2]

  const { data, loading } = useLoad(async () => {
    const [d, plans] = await Promise.all([cargarDatos(), api.list('meal_plan', { where: [['date', 'gte', hoy], ['date', 'lte', fin], ['cooked', 'eq', false]] })])
    return faltaEnRango(plans, d, ini, fin, hoy)
  }, [ini, fin, hoy], ['meal_plan', 'recipes', 'recipe_ingredients', 'pantry_items'])

  return (
    <div className="stack-lg">
      <div className="nut-toolbar">
        <Segmented value={rango} onChange={setRango} options={[
          { value: 'semana', label: 'Esta semana' }, { value: 'siguiente', label: 'La que viene' }, { value: '14', label: '14 días' }, { value: 'otro', label: 'Elegir' },
        ]} />
        <span className="small muted">{ini > fin ? 'Sin días' : `${f(ini, "EEE d MMM")} – ${f(fin, "EEE d MMM")}`}</span>
      </div>
      {rango === 'otro' && (
        <div className="row-wrap">
          <Field label="Desde"><Input type="date" value={ini2} min={hoy} onChange={(e) => setIni2(e.target.value)} /></Field>
          <Field label="Hasta"><Input type="date" value={fin2} min={ini2} onChange={(e) => setFin2(e.target.value)} /></Field>
        </div>
      )}

      {loading && !data ? <Loading /> : !data || data.planes === 0 ? (
        <Empty icon={CalendarDays} title="No hay platos pendientes en estas fechas" text="Pon platos con receta en el menú y aquí saldrá lo que falta comprar."
          action={<Link to="/comidas"><Button variant="primary">Ir al menú</Button></Link>} />
      ) : (
        <>
          <div className="grid-4">
            <Card><Stat label="Platos" value={data.planes} sub="sin cocinar" /></Card>
            <Card><Stat label="Por comprar" value={data.falta.length} color={data.falta.length ? 'var(--warning)' : undefined} sub={data.falta.length ? 'ingredientes' : 'nada'} /></Card>
            <Card><Stat label="Ya tenéis" value={data.tenemos.length} color="var(--success)" sub="ingredientes" /></Card>
          </div>

          <Card title="Por comprar" icon={ShoppingCart}
            action={data.falta.length > 0 && <Button variant="primary" size="sm" icon={ShoppingCart} onClick={() => anadirFaltas(data.falta)}>Añadir todo a la compra</Button>}>
            {data.falta.length === 0 ? (
              <div className="nut-aviso ok"><CheckCircle2 size={17} />Tenéis todo lo que pide el menú</div>
            ) : (
              <div className="list">
                {data.falta.map((n) => (
                  <div key={n.key + n.base} className="list-item">
                    <div className="grow">
                      <div className="strong">{n.name.charAt(0).toUpperCase() + n.name.slice(1)}</div>
                      <div className="tiny faint">
                        {data.usos(n) === 1 ? '1 plato' : `${data.usos(n)} platos`}
                        {n.total > n.amount + 1e-9 ? ` · hacen falta ${cantidad(n.total, n.base)}, tenéis ${cantidad(n.total - n.amount, n.base)}` : ''}
                      </div>
                    </div>
                    <span className="num strong" style={{ color: 'var(--warning)' }}>{cantidad(n.amount, n.base)}</span>
                    <IconButton icon={Plus} label="Añadir a la compra" size="sm" variant="outline" onClick={() => anadirFaltas([n])} />
                  </div>
                ))}
              </div>
            )}
          </Card>

          {data.tenemos.length > 0 && (
            <Card title="Ya tenéis" icon={PackageCheck}>
              <div className="list">
                {data.tenemos.map((n) => (
                  <div key={n.key + n.base} className="list-item">
                    <CheckCircle2 size={16} style={{ color: 'var(--success)', flexShrink: 0 }} />
                    <span className="grow">{n.name.charAt(0).toUpperCase() + n.name.slice(1)}</span>
                    {'otraUnidad' in n && n.otraUnidad ? <Badge tone="info">en otra unidad</Badge> : null}
                    <span className="num muted small">{cantidad(n.amount, n.base)}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
