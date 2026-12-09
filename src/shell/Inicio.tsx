import type { CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CalendarDays, Bell, ShoppingBasket, Sparkles, Palmtree, Wallet, Scale, UtensilsCrossed, Briefcase, Clapperboard, ChevronRight, Cake, Dumbbell, Brush,
} from 'lucide-react'
import { api, useLoad } from '../lib/api'
import { useSession } from '../lib/session'
import { Page, Card, Avatar, Badge, Progress, Empty, Loading, Dot, Button } from '../ui'
import { addDaysStr, cuando, daysUntil, eur0, fecha, fechaLarga, hora, num, todayStr, cap } from '../lib/format'
import type { CalEvent, Holiday, Profile } from '../lib/types'
import './inicio.css'

const REGION: Record<string, string[]> = { madrid: ['nacional', 'madrid_cm', 'madrid_capital'], guadalajara: ['nacional', 'clm', 'guadalajara_capital'] }

/** Días laborables de vacaciones gastados (sin fines de semana ni festivos de su región). */
function usedDays(days: { date: string; half_day: boolean }[], holidays: Holiday[], p: Profile) {
  const hol = new Set(holidays.filter((h) => REGION[p.holiday_region]?.includes(h.scope) || h.scope === 'propio').map((h) => h.date))
  return days.reduce((acc, d) => {
    const wd = new Date(d.date + 'T12:00:00').getDay()
    if (wd === 0 || wd === 6 || hol.has(d.date)) return acc
    return acc + (d.half_day ? 0.5 : 1)
  }, 0)
}

/** Próximas apariciones de un evento repetido dentro de [desde, hasta]. */
function occurrences(e: CalEvent, from: string, to: string): string[] {
  const start = e.start_at.slice(0, 10)
  if (!e.recurrence) return start >= from && start <= to ? [start] : []
  const out: string[] = []
  const d = new Date(start + 'T12:00:00')
  for (let i = 0; i < 800 && out.length < 3; i++) {
    const s = d.toISOString().slice(0, 10)
    if (s > to) break
    if (s >= from) out.push(s)
    if (e.recurrence === 'anual') d.setFullYear(d.getFullYear() + 1)
    else if (e.recurrence === 'mensual') d.setMonth(d.getMonth() + 1)
    else d.setDate(d.getDate() + 7)
  }
  return out
}

export default function Inicio() {
  const s = useSession()
  const nav = useNavigate()
  const today = todayStr()
  const in14 = addDaysStr(today, 14)
  const year = new Date().getFullYear()
  const monthStart = today.slice(0, 8) + '01'

  const { data, loading } = useLoad(async () => {
    const [events, cats, reminders, notifs, media, memories, items, chores, vacDays, allow, holidays, office, expenses, plans, recipes, metrics, workouts] = await Promise.all([
      api.list('events'), api.list('event_categories'), api.list('reminders', { where: [['done', 'eq', false]], order: [['due_date', 'asc']] }),
      api.list('notifications', { where: [['read_at', 'is', null]] }),
      api.list('media_items', { where: [['status', 'eq', 'propuesta']] }), api.list('memories', { where: [['kind', 'eq', 'propuesta'], ['status', 'eq', 'pendiente']] }),
      api.list('shopping_items', { where: [['checked', 'eq', false]] }), api.list('chores', { order: [['next_due', 'asc']] }),
      api.list('vacation_days', { where: [['date', 'gte', `${year}-01-01`], ['date', 'lte', `${year}-12-31`]] }), api.list('vacation_allowances', { where: [['year', 'eq', year]] }),
      api.list('holidays', { where: [['date', 'gte', `${year}-01-01`], ['date', 'lte', `${year + 1}-12-31`]] }),
      api.list('office_days', { where: [['date', 'gte', today], ['date', 'lte', addDaysStr(today, 6)]] }),
      api.list('expenses', { where: [['date', 'gte', monthStart], ['date', 'lte', today]] }),
      api.list('meal_plan', { where: [['date', 'eq', today]] }), api.list('recipes'),
      api.list('body_metrics', { where: [['user_id', 'eq', s.uid]], order: [['date', 'desc']], limit: 30 }),
      api.list('workouts', { where: [['started_at', 'gte', addDaysStr(today, -7)]] }),
    ])
    return { events, cats, reminders, notifs, media, memories, items, chores, vacDays, allow, holidays, office, expenses, plans, recipes, metrics, workouts }
  }, [s.uid, today], ['events', 'reminders', 'notifications', 'media_items', 'memories', 'shopping_items', 'chores', 'vacation_days', 'vacation_allowances', 'office_days', 'expenses', 'meal_plan', 'body_metrics', 'workouts'])

  if (loading || !data) return <Page title={`Hola, ${s.me?.display_name}`}><Loading /></Page>
  const d = data
  const people = [s.me!, ...(s.partner ? [s.partner] : [])]

  // Agenda: hoy y próximos 14 días (incluye cumpleaños anuales)
  const agenda = d.events.flatMap((e) => occurrences(e, today, in14).map((date) => ({ e, date })))
    .sort((a, b) => (a.date + a.e.start_at.slice(10)).localeCompare(b.date + b.e.start_at.slice(10)))
  const todayEvents = agenda.filter((a) => a.date === today)
  const nextEvents = agenda.filter((a) => a.date !== today).slice(0, 6)
  const holidaysSoon = d.holidays.filter((h) => h.date >= today && h.date <= addDaysStr(today, 30) && h.scope !== 'propio')
  const catOf = (id: string | null) => d.cats.find((c) => c.id === id)

  // Avisos que tocan ya (dentro de su margen)
  const dueReminders = d.reminders.filter((r) => daysUntil(r.due_date) <= r.remind_days_before && (!r.user_id || r.user_id === s.uid))
  const forMe = d.media.filter((m) => m.added_by !== s.uid && !m.partner_response)
  const plansForMe = d.memories.filter((m) => m.created_by !== s.uid)
  const choresDue = d.chores.filter((c) => c.next_due && c.next_due <= today)
  const spent = d.expenses.reduce((a, e) => a + Number(e.amount), 0)
  const weights = d.metrics.filter((m) => m.weight_kg != null)
  const w0 = weights[0]?.weight_kg, wPrev = weights.find((m) => daysUntil(m.date) <= -7)?.weight_kg
  const myWorkouts = d.workouts.filter((w) => w.user_id === s.uid && w.ended_at).length

  const hour = new Date().getHours()
  const saludo = hour < 7 ? 'Buenas noches' : hour < 14 ? 'Buenos días' : hour < 21 ? 'Buenas tardes' : 'Buenas noches'

  return (
    <Page title={`${saludo}, ${s.me?.display_name}`} subtitle={cap(fechaLarga(today))}>
      {(forMe.length > 0 || plansForMe.length > 0 || dueReminders.length > 0) && (
        <div className="home-alerts">
          {forMe.map((m) => (
            <div key={m.id} className="home-alert" onClick={() => nav('/ocio/pelis?id=' + m.id)}>
              <Avatar id={m.added_by} size={34} />
              <div className="grow"><b>{s.name(m.added_by)}</b> te propone {m.media_type === 'tv' ? 'la serie' : 'la película'} <b>«{m.title}»</b></div>
              <Clapperboard size={18} /><ChevronRight size={18} className="faint" />
            </div>
          ))}
          {plansForMe.map((m) => (
            <div key={m.id} className="home-alert" onClick={() => nav('/ocio/planes?id=' + m.id)}>
              <Avatar id={m.created_by} size={34} />
              <div className="grow"><b>{s.name(m.created_by)}</b> propone un plan: <b>{m.title}</b></div>
              <Sparkles size={18} /><ChevronRight size={18} className="faint" />
            </div>
          ))}
          {dueReminders.slice(0, 4).map((r) => {
            const n = daysUntil(r.due_date)
            return (
              <div key={r.id} className={`home-alert ${n < 0 ? 'bad' : 'warn'}`} onClick={() => nav(r.entity_type === 'poliza' || r.entity_type === 'servicio' ? '/coche' : '/')}>
                <span className="icon-tile" style={{ width: 34, height: 34 }}><Bell size={17} /></span>
                <div className="grow"><b>{r.title}</b> <span className="muted">· {fecha(r.due_date)} ({cuando(r.due_date)})</span>{r.body && <div className="small muted">{r.body}</div>}</div>
                <ChevronRight size={18} className="faint" />
              </div>
            )
          })}
        </div>
      )}

      <div className="home-grid">
        <Card title="Hoy" icon={CalendarDays} style={{ '--sec': '#6366f1' } as CSSProperties} action={<Button size="sm" variant="ghost" onClick={() => nav('/calendario')}>Calendario</Button>} className="span-2">
          <div className="stack">
            {people.length > 0 && (
              <div className="row-wrap">
                {people.map((p) => {
                  const o = d.office.find((x) => x.user_id === p.id && x.date === today)
                  const v = d.vacDays.find((x) => x.user_id === p.id && x.date === today)
                  return <Badge key={p.id} color={p.color}>{p.avatar_emoji} {p.display_name}: {v ? '🌴 vacaciones' : o ? (o.kind === 'oficina' ? '🏢 oficina' : o.kind === 'viaje' ? '✈️ viaje' : '🏠 teletrabajo') : '—'}</Badge>
                })}
                {d.holidays.filter((h) => h.date === today).map((h) => <Badge key={h.id} tone="bad">🎉 {h.name}</Badge>)}
              </div>
            )}
            {todayEvents.length === 0 ? <p className="muted small">Nada en el calendario para hoy.</p> : (
              <div className="list">
                {todayEvents.map(({ e }) => (
                  <div key={e.id} className="list-item clickable" onClick={() => nav('/calendario?fecha=' + today)}>
                    <Dot color={e.scope === 'compartido' ? s.color(null) : s.color(e.owner_id)} size={10} />
                    <div className="grow"><div className="strong">{e.title}</div><div className="tiny muted">{e.all_day ? 'Todo el día' : hora(e.start_at)}{e.location ? ' · ' + e.location : ''}</div></div>
                    {catOf(e.category_id) && <Badge color={catOf(e.category_id)!.color}>{catOf(e.category_id)!.name}</Badge>}
                  </div>
                ))}
              </div>
            )}
            {d.plans.length > 0 && (
              <div className="row-wrap small"><UtensilsCrossed size={15} className="faint" />
                {d.plans.sort((a, b) => a.meal.localeCompare(b.meal)).map((p) => <span key={p.id} className="badge">{cap(p.meal)}: {d.recipes.find((r) => r.id === p.recipe_id)?.name ?? p.title}</span>)}
              </div>
            )}
          </div>
        </Card>

        <Card title="Próximos días" icon={Cake} style={{ '--sec': '#ec4899' } as CSSProperties}>
          {nextEvents.length === 0 && holidaysSoon.length === 0 ? <p className="muted small">Sin planes a la vista.</p> : (
            <div className="list">
              {nextEvents.map(({ e, date }) => (
                <div key={e.id + date} className="list-item clickable" onClick={() => nav('/calendario?fecha=' + date)}>
                  <div className="date-chip"><b>{date.slice(8)}</b><span>{fecha(date).split(' ')[1]}</span></div>
                  <div className="grow"><div className="ellipsis strong small">{e.title}</div><div className="tiny muted">{cuando(date)} · {e.scope === 'compartido' ? 'Los dos' : s.name(e.owner_id)}</div></div>
                  <Dot color={e.scope === 'compartido' ? s.color(null) : s.color(e.owner_id)} />
                </div>
              ))}
              {holidaysSoon.slice(0, 2).map((h) => (
                <div key={h.id} className="list-item"><div className="date-chip hol"><b>{h.date.slice(8)}</b><span>{fecha(h.date).split(' ')[1]}</span></div>
                  <div className="grow"><div className="small strong">{h.name}</div><div className="tiny muted">Festivo {h.scope.includes('madrid') ? 'Madrid' : h.scope === 'nacional' ? 'nacional' : 'Guadalajara'} · {cuando(h.date)}</div></div></div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Vacaciones" icon={Palmtree} style={{ '--sec': '#f59e0b' } as CSSProperties} onClick={() => nav('/calendario/vacaciones')}>
          <div className="stack">
            {people.map((p) => {
              const a = d.allow.find((x) => x.user_id === p.id)
              const total = a ? Number(a.days_total) + Number(a.carry_over) : 23
              const used = usedDays(d.vacDays.filter((x) => x.user_id === p.id && x.date <= today), d.holidays, p)
              const planned = usedDays(d.vacDays.filter((x) => x.user_id === p.id && x.date > today), d.holidays, p)
              const left = total - used - planned
              return (
                <div key={p.id} className="stack-sm">
                  <div className="between"><span className="row small strong"><Avatar id={p.id} size={22} />{p.display_name}</span><span className="num"><b style={{ fontSize: '1.25rem' }}>{num(left, left % 1 ? 1 : 0)}</b> <span className="tiny muted">de {num(total, total % 1 ? 1 : 0)} libres</span></span></div>
                  <Progress value={used + planned} max={total} color={p.color} />
                  <span className="tiny faint">{num(used, used % 1 ? 1 : 0)} disfrutados · {num(planned, planned % 1 ? 1 : 0)} planificados</span>
                </div>
              )
            })}
          </div>
        </Card>

        <Card title="La compra" icon={ShoppingBasket} style={{ '--sec': '#14b8a6' } as CSSProperties} onClick={() => nav('/casa')}>
          {d.items.length === 0 ? <p className="muted small">La lista está vacía.</p> : (
            <div className="stack-sm">
              <div className="stat"><span className="val">{d.items.length}</span><span className="sub">cosas por comprar</span></div>
              <div className="row-wrap">{d.items.slice(0, 8).map((i) => <span key={i.id} className="badge">{i.name}</span>)}{d.items.length > 8 && <span className="badge">+{d.items.length - 8}</span>}</div>
            </div>
          )}
        </Card>

        <Card title="Casa" icon={Brush} style={{ '--sec': '#06b6d4' } as CSSProperties} onClick={() => nav('/casa/tareas')}>
          {choresDue.length === 0 ? <p className="muted small">Todo al día ✨</p> : (
            <div className="list">
              {choresDue.slice(0, 4).map((c) => (
                <div key={c.id} className="list-item"><Dot color={c.next_due! < today ? 'var(--danger)' : 'var(--warning)'} /><span className="grow small ellipsis">{c.title}</span><span className="tiny muted">{c.assigned_to ? s.name(c.assigned_to) : ''} {c.next_due! < today ? cuando(c.next_due!) : 'hoy'}</span></div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Este mes" icon={Wallet} style={{ '--sec': '#10b981' } as CSSProperties} onClick={() => nav('/dinero')}>
          <div className="stat"><span className="val">{eur0(spent)}</span><span className="sub">gastado en {fecha(today).split(' ')[1]} · {d.expenses.length} movimientos</span></div>
        </Card>

        <Card title="Tú" icon={Scale} style={{ '--sec': '#8b5cf6' } as CSSProperties} onClick={() => nav('/salud/cuerpo')}>
          <div className="row" style={{ gap: 24 }}>
            <div className="stat"><span className="val">{w0 ? num(w0, 1) : '—'}<span className="small muted"> kg</span></span>
              <span className="sub">{w0 && wPrev ? `${w0 - wPrev > 0 ? '+' : ''}${num(w0 - wPrev, 1)} kg en 7 días` : 'Registra tu peso'}</span></div>
            <div className="stat"><span className="val"><Dumbbell size={20} style={{ verticalAlign: -2 }} /> {myWorkouts}</span><span className="sub">entrenos esta semana</span></div>
          </div>
        </Card>

        {s.me?.works_office && (
          <Card title="Oficina esta semana" icon={Briefcase} style={{ '--sec': '#0ea5e9' } as CSSProperties} onClick={() => nav('/calendario/oficina')}>
            <div className="week-office">
              {Array.from({ length: 7 }, (_, i) => addDaysStr(today, i)).filter((x) => { const w = new Date(x + 'T12:00:00').getDay(); return w !== 0 && w !== 6 }).map((x) => (
                <div key={x} className="wo-day">
                  <span className="tiny faint">{fecha(x)}</span>
                  {people.map((p) => { const o = d.office.find((y) => y.user_id === p.id && y.date === x && y.kind === 'oficina'); return <span key={p.id} className="wo-dot" style={{ background: o ? p.color : 'var(--surface-2)' }} title={p.display_name} /> })}
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
      {d.events.length === 0 && d.items.length === 0 && <Empty title="Empieza por el calendario" text="Añade vuestro primer plan o la lista de la compra." action={<Button variant="primary" onClick={() => nav('/calendario')}>Abrir calendario</Button>} />}
    </Page>
  )
}
