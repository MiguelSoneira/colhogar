import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { endOfWeek, startOfWeek } from 'date-fns'
import { Plus, Check, Sparkles, ListTodo, Trash2, Repeat, CalendarClock, Trophy } from 'lucide-react'
import { api, useList } from '../../lib/api'
import { useSession } from '../../lib/session'
import { cuando, daysUntil, fecha, hace, toDateStr, todayStr, addDaysStr } from '../../lib/format'
import type { Chore, ChoreLog, Task } from '../../lib/types'
import { Page, Card, Button, Field, Input, Textarea, Switch, Segmented, Chip, Badge, Avatar, Empty, Loading, Sheet, PersonPicker, intenta, confirmar } from '../../ui'
import { TABS, hasTurno, cleanNotes, withTurno } from './shared'

const freqLabel = (f: number | null) => (!f ? 'Sin repetir' : f === 1 ? 'cada día' : `cada ${f} días`)
const PRIO: Record<1 | 2 | 3, { label: string; tone?: 'bad' | 'warn' }> = { 1: { label: 'Alta', tone: 'bad' }, 2: { label: 'Media', tone: 'warn' }, 3: { label: 'Baja' } }

export default function Tareas() {
  const [params, setParams] = useSearchParams()
  const today = todayStr()
  const chores = useList('chores', { order: [['next_due', 'asc']] })
  const logs = useList('chore_log', { where: [['done_on', 'gte', addDaysStr(today, -120)]], order: [['done_on', 'desc']] })
  const tasks = useList('tasks', { order: [['created_at', 'desc']] })

  const [choreSheet, setChoreSheet] = useState<Chore | 'new' | null>(null)
  const [taskSheet, setTaskSheet] = useState<Task | 'new' | null>(null)

  // ?id= abre la ficha (enlaces desde avisos)
  const linkId = params.get('id')
  useEffect(() => {
    if (!linkId || chores.loading || tasks.loading) return
    const c = chores.data.find((x) => x.id === linkId)
    const t = tasks.data.find((x) => x.id === linkId)
    if (c) setChoreSheet(c)
    else if (t) setTaskSheet(t)
    setParams((p) => { p.delete('id'); return p }, { replace: true })
  }, [linkId, chores.loading, tasks.loading]) // eslint-disable-line react-hooks/exhaustive-deps

  if (chores.loading || tasks.loading) return <Page title="Casa" tabs={TABS}><Loading /></Page>

  const atrasadas = chores.data.filter((c) => c.next_due && c.next_due < today).length
  const hoy = chores.data.filter((c) => c.next_due === today).length

  return (
    <Page
      title="Casa"
      subtitle={atrasadas ? `${atrasadas} ${atrasadas === 1 ? 'tarea atrasada' : 'tareas atrasadas'}${hoy ? ` · ${hoy} para hoy` : ''}` : hoy ? `${hoy} para hoy` : 'Todo al día'}
      tabs={TABS}
    >
      <div className="casa-two">
        <div className="stack">
          <Marcador logs={logs.data} />
          <Chores chores={chores.data} logs={logs.data} onOpen={setChoreSheet} onNew={() => setChoreSheet('new')} reload={chores.reload} />
        </div>
        <Tasks tasks={tasks.data} onOpen={setTaskSheet} onNew={() => setTaskSheet('new')} />
      </div>

      {choreSheet && <ChoreForm key={choreSheet === 'new' ? 'new' : choreSheet.id} value={choreSheet} rooms={[...new Set(chores.data.map((c) => c.room).filter(Boolean) as string[])]} onClose={() => setChoreSheet(null)} />}
      {taskSheet && <TaskForm key={taskSheet === 'new' ? 'new' : taskSheet.id} value={taskSheet} categories={[...new Set(tasks.data.map((t) => t.category).filter(Boolean) as string[])]} onClose={() => setTaskSheet(null)} />}
    </Page>
  )
}

function Marcador({ logs }: { logs: ChoreLog[] }) {
  const s = useSession()
  const monday = toDateStr(startOfWeek(new Date(), { weekStartsOn: 1 }))
  const week = logs.filter((l) => l.done_on >= monday)
  const people = [s.me, s.partner].filter(Boolean) as NonNullable<typeof s.me>[]
  const counts = people.map((p) => ({ p, n: week.filter((l) => l.done_by === p.id).length }))
  const total = counts.reduce((t, c) => t + c.n, 0)
  return (
    <Card className="tight">
      <div className="stack-sm">
        <div className="between small"><span className="row strong"><Trophy size={16} style={{ color: 'var(--accent)' }} />Esta semana</span><span className="faint">{total} {total === 1 ? 'hecha' : 'hechas'}</span></div>
        <div className="casa-score">
          {counts[0] && <span className="casa-score-side"><Avatar id={counts[0].p.id} size={26} /><b>{counts[0].n}</b></span>}
          <div className="casa-score-bar">
            {total > 0 ? counts.map((c) => <div key={c.p.id} style={{ width: `${(c.n / total) * 100}%`, background: c.p.color }} />) : null}
          </div>
          {counts[1] && <span className="casa-score-side"><b>{counts[1].n}</b><Avatar id={counts[1].p.id} size={26} /></span>}
        </div>
      </div>
    </Card>
  )
}

/* ───────── Limpieza y tareas periódicas ───────── */
function Chores({ chores, logs, onOpen, onNew, reload }: { chores: Chore[]; logs: ChoreLog[]; onOpen: (c: Chore) => void; onNew: () => void; reload: () => Promise<void> }) {
  const s = useSession()
  const today = todayStr()
  const weekEnd = toDateStr(endOfWeek(new Date(), { weekStartsOn: 1 }))
  const [busy, setBusy] = useState<string | null>(null)

  const groups = useMemo(() => {
    const g: { key: string; label: string; tone?: 'bad' | 'warn'; items: Chore[] }[] = [
      { key: 'late', label: 'Atrasadas', tone: 'bad', items: [] },
      { key: 'today', label: 'Hoy', tone: 'warn', items: [] },
      { key: 'week', label: 'Esta semana', items: [] },
      { key: 'later', label: 'Más adelante', items: [] },
    ]
    for (const c of chores) {
      const d = c.next_due
      const i = !d ? 3 : d < today ? 0 : d === today ? 1 : d <= weekEnd ? 2 : 3
      g[i].items.push(c)
    }
    for (const x of g) x.items.sort((a, b) => (a.next_due ?? '9999').localeCompare(b.next_due ?? '9999') || a.title.localeCompare(b.title))
    return g.filter((x) => x.items.length)
  }, [chores, today, weekEnd])

  async function done(c: Chore) {
    setBusy(c.id)
    await intenta(async () => {
      await api.insert('chore_log', { chore_id: c.id, done_on: todayStr() })
      if (hasTurno(c.notes) && s.partner) {
        const other = s.uid === s.partner.id ? s.me?.id : s.partner.id
        if (other) await api.update('chores', c.id, { assigned_to: other })
      }
      await reload()
    }, hasTurno(c.notes) && s.partner ? `Hecho. Ahora le toca a ${s.name(s.uid === s.partner.id ? s.me?.id : s.partner.id)}` : `«${c.title}» hecho`)
    setBusy(null)
  }

  return (
    <Card title="Limpieza y tareas periódicas" icon={Sparkles} action={<Button size="sm" variant="ghost" icon={Plus} onClick={onNew}>Nueva</Button>}>
      {!chores.length ? (
        <Empty icon={Sparkles} title="Sin tareas de casa" text="Apunta lo que se repite: baños, sábanas, basura…" action={<Button variant="primary" icon={Plus} onClick={onNew}>Nueva tarea</Button>} />
      ) : (
        <div>
          {groups.map((g) => (
            <div key={g.key}>
              <div className={`casa-due-head ${g.tone ?? ''}`}><span>{g.label}</span><span>{g.items.length}</span></div>
              {g.items.map((c) => {
                const last = logs.find((l) => l.chore_id === c.id)
                const lastOn = last?.done_on ?? c.last_done
                const late = !!c.next_due && c.next_due < today
                return (
                  <div key={c.id} className="casa-item">
                    <div className="casa-item-main" onClick={() => onOpen(c)}>
                      <div className="casa-item-name">
                        <span className="ellipsis">{c.title}</span>
                        {hasTurno(c.notes) && <Repeat size={13} className="faint" aria-label="Se turna" />}
                      </div>
                      <div className="casa-item-meta">
                        {c.room && <span>{c.room}</span>}
                        <span>{freqLabel(c.frequency_days)}</span>
                        {c.next_due && <span style={late ? { color: 'var(--danger)', fontWeight: 650 } : undefined}>{late ? `tocaba ${cuando(c.next_due)}` : c.next_due === today ? 'toca hoy' : `toca ${daysUntil(c.next_due) === 1 ? 'mañana' : fecha(c.next_due)}`}</span>}
                      </div>
                      <div className="casa-item-meta">
                        {lastOn ? (
                          <span className="row" style={{ gap: 5 }}>Última: {lastOn === today ? 'hoy' : hace(lastOn + 'T12:00:00')}{last && <> · <Avatar id={last.done_by} size={16} /> {s.name(last.done_by)}</>}</span>
                        ) : <span>Nunca hecha</span>}
                      </div>
                    </div>
                    <div className="casa-item-side">
                      <span title={c.assigned_to ? `Le toca a ${s.name(c.assigned_to)}` : 'Cualquiera'}><Avatar id={c.assigned_to} size={26} /></span>
                      <Button size="sm" variant={late || c.next_due === today ? 'primary' : 'outline'} icon={Check} loading={busy === c.id} onClick={() => done(c)}>Hecho</Button>
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

function ChoreForm({ value, rooms, onClose }: { value: Chore | 'new'; rooms: string[]; onClose: () => void }) {
  const s = useSession()
  const isNew = value === 'new'
  const c = isNew ? null : value
  const [f, setF] = useState({
    title: c?.title ?? '', room: c?.room ?? '', freq: c?.frequency_days ? String(c.frequency_days) : '7',
    assigned_to: c?.assigned_to ?? null as string | null, next_due: c?.next_due ?? todayStr(), is_cleaning: c?.is_cleaning ?? true,
    turno: hasTurno(c?.notes ?? null), notes: cleanNotes(c?.notes ?? null),
  })
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))

  const save = () => intenta(async () => {
    if (!f.title.trim()) throw new Error('Ponle un nombre')
    const freq = Math.round(Number(f.freq))
    const row = {
      title: f.title.trim(), room: f.room.trim() || null, frequency_days: freq > 0 ? freq : null, assigned_to: f.assigned_to,
      next_due: f.next_due || null, is_cleaning: f.is_cleaning, notes: withTurno(f.notes, f.turno),
    }
    if (c) await api.update('chores', c.id, row)
    else await api.insert('chores', row)
    onClose()
  }, 'Guardado')
  const del = async () => {
    if (!c || !(await confirmar(`¿Borrar «${c.title}»?`, { detail: 'Se borra también su historial.', danger: true }))) return
    await intenta(async () => { await api.removeWhere('chore_log', [['chore_id', 'eq', c.id]]); await api.remove('chores', c.id) }, 'Borrada')
    onClose()
  }

  return (
    <Sheet open onClose={onClose} title={isNew ? 'Nueva tarea de casa' : c!.title} footer={<>
      {c && <Button variant="danger" icon={Trash2} onClick={del} style={{ marginRight: 'auto' }}>Borrar</Button>}
      <Button variant="ghost" onClick={onClose}>Cancelar</Button>
      <Button variant="primary" onClick={save}>Guardar</Button>
    </>}>
      <div className="form-grid">
        <Field label="Tarea" full><Input autoFocus={isNew} value={f.title} placeholder="Baños a fondo" onChange={(e) => set({ title: e.target.value })} /></Field>
        <Field label="Sala">
          <Input list="casa-rooms" value={f.room} placeholder="Cocina, baño…" onChange={(e) => set({ room: e.target.value })} />
          <datalist id="casa-rooms">{rooms.map((r) => <option key={r} value={r} />)}</datalist>
        </Field>
        <Field label="Próxima vez"><Input type="date" value={f.next_due} onChange={(e) => set({ next_due: e.target.value })} /></Field>
        <Field label="Cada cuántos días" full>
          <div className="row-wrap">
            <Input type="number" min={1} inputMode="numeric" value={f.freq} onChange={(e) => set({ freq: e.target.value })} style={{ width: 90 }} />
            {[1, 2, 7, 14, 30].map((n) => <Chip key={n} on={f.freq === String(n)} onClick={() => set({ freq: String(n) })}>{n === 1 ? 'Diaria' : n === 7 ? 'Semanal' : n === 14 ? 'Quincenal' : n === 30 ? 'Mensual' : `${n} días`}</Chip>)}
          </div>
        </Field>
        <Field label="Le toca a" full><PersonPicker value={f.assigned_to} onChange={(v) => set({ assigned_to: v })} bothLabel="Cualquiera" /></Field>
        <div className="full stack-sm">
          <Switch on={f.turno} onChange={(v) => set({ turno: v, assigned_to: v && !f.assigned_to ? s.uid : f.assigned_to })} label="Turnar: al hacerla, le toca al otro" />
          <Switch on={f.is_cleaning} onChange={(v) => set({ is_cleaning: v })} label="Es de limpieza" />
        </div>
        <Field label="Notas" full><Textarea rows={2} style={{ minHeight: 64 }} value={f.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
      </div>
    </Sheet>
  )
}

/* ───────── Tareas puntuales ───────── */
function Tasks({ tasks, onOpen, onNew }: { tasks: Task[]; onOpen: (t: Task) => void; onNew: () => void }) {
  const s = useSession()
  const today = todayStr()
  const [view, setView] = useState<'pend' | 'done'>('pend')
  const [who, setWho] = useState<string>('all')
  const [quick, setQuick] = useState('')

  const byWho = tasks.filter((t) => who === 'all' || (who === 'both' ? t.assigned_to === null : t.assigned_to === who))
  const pend = byWho.filter((t) => !t.done).sort((a, b) => a.priority - b.priority || (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'))
  const done = byWho.filter((t) => t.done).sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? ''))
  const shown = view === 'pend' ? pend : done.slice(0, 40)

  async function toggle(t: Task) {
    await intenta(() => api.update('tasks', t.id, { done: !t.done, done_at: !t.done ? new Date().toISOString() : null }))
  }
  async function add() {
    const title = quick.trim()
    if (!title) return
    setQuick('')
    await intenta(() => api.insert('tasks', { title, priority: 2, done: false, assigned_to: who !== 'all' && who !== 'both' ? who : null }))
  }

  const people = [s.me, s.partner].filter(Boolean) as NonNullable<typeof s.me>[]

  return (
    <Card title="Tareas puntuales" icon={ListTodo} action={<Button size="sm" variant="ghost" icon={Plus} onClick={onNew}>Nueva</Button>}>
      <div className="stack">
        <Input icon={Plus} value={quick} placeholder="Apuntar una tarea y Enter" onChange={(e) => setQuick(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} enterKeyHint="done" />
        <div className="between" style={{ flexWrap: 'wrap', rowGap: 8 }}>
          <Segmented value={view} onChange={setView} options={[{ value: 'pend', label: `Pendientes · ${pend.length}` }, { value: 'done', label: `Hechas · ${done.length}` }]} />
          <div className="row-wrap">
            <Chip on={who === 'all'} onClick={() => setWho('all')}>Todas</Chip>
            {people.map((p) => <Chip key={p.id} on={who === p.id} color={p.color} onClick={() => setWho(p.id)}>{p.avatar_emoji} {p.display_name}</Chip>)}
            <Chip on={who === 'both'} onClick={() => setWho('both')}>💞</Chip>
          </div>
        </div>
        {!shown.length ? (
          <Empty icon={view === 'pend' ? Check : ListTodo} title={view === 'pend' ? 'Nada pendiente' : 'Aún no hay tareas hechas'} />
        ) : (
          <div>
            {shown.map((t) => {
              const late = !t.done && !!t.due_date && t.due_date < today
              return (
                <div key={t.id} className={`casa-item ${t.done ? 'done' : ''}`}>
                  <button type="button" className={`casa-check round ${t.done ? 'on' : ''}`} onClick={() => toggle(t)} aria-pressed={t.done} aria-label={t.done ? 'Marcar pendiente' : 'Marcar hecha'}>
                    {t.done && <Check size={16} strokeWidth={3} />}
                  </button>
                  <div className="casa-item-main" onClick={() => onOpen(t)}>
                    <div className="casa-item-name"><span className="ellipsis">{t.title}</span></div>
                    <div className="casa-item-meta">
                      {!t.done && <Badge tone={PRIO[t.priority].tone}>{PRIO[t.priority].label}</Badge>}
                      {t.due_date && !t.done && <span className="row" style={{ gap: 4, ...(late ? { color: 'var(--danger)', fontWeight: 650 } : {}) }}><CalendarClock size={13} />{t.due_date === today ? 'hoy' : late ? `venció ${cuando(t.due_date)}` : fecha(t.due_date)}</span>}
                      {t.done && t.done_at && <span>hecha {hace(t.done_at)}</span>}
                      {t.category && <span>{t.category}</span>}
                    </div>
                  </div>
                  <Avatar id={t.assigned_to} size={24} />
                </div>
              )
            })}
          </div>
        )}
      </div>
    </Card>
  )
}

function TaskForm({ value, categories, onClose }: { value: Task | 'new'; categories: string[]; onClose: () => void }) {
  const t = value === 'new' ? null : value
  const [f, setF] = useState({
    title: t?.title ?? '', notes: t?.notes ?? '', assigned_to: t?.assigned_to ?? null as string | null,
    due_date: t?.due_date ?? '', priority: String(t?.priority ?? 2) as '1' | '2' | '3', category: t?.category ?? '',
  })
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))
  const save = () => intenta(async () => {
    if (!f.title.trim()) throw new Error('Ponle un título')
    const row = {
      title: f.title.trim(), notes: f.notes.trim() || null, assigned_to: f.assigned_to, due_date: f.due_date || null,
      priority: Number(f.priority) as 1 | 2 | 3, category: f.category.trim() || null,
    }
    if (t) await api.update('tasks', t.id, row)
    else await api.insert('tasks', { ...row, done: false })
    onClose()
  }, 'Guardado')
  const del = async () => {
    if (!t || !(await confirmar(`¿Borrar «${t.title}»?`, { danger: true }))) return
    await intenta(() => api.remove('tasks', t.id), 'Borrada')
    onClose()
  }
  return (
    <Sheet open onClose={onClose} title={t ? 'Tarea' : 'Nueva tarea'} footer={<>
      {t && <Button variant="danger" icon={Trash2} onClick={del} style={{ marginRight: 'auto' }}>Borrar</Button>}
      {t && <Button variant="outline" icon={Check} onClick={() => intenta(async () => { await api.update('tasks', t.id, { done: !t.done, done_at: t.done ? null : new Date().toISOString() }); onClose() })}>{t.done ? 'Reabrir' : 'Hecha'}</Button>}
      <Button variant="primary" onClick={save}>Guardar</Button>
    </>}>
      <div className="form-grid">
        <Field label="Qué hay que hacer" full><Input autoFocus={!t} value={f.title} placeholder="Llamar al fontanero" onChange={(e) => set({ title: e.target.value })} /></Field>
        <Field label="Prioridad" full>
          <Segmented value={f.priority} onChange={(v) => set({ priority: v })} options={[{ value: '1', label: 'Alta' }, { value: '2', label: 'Media' }, { value: '3', label: 'Baja' }]} />
        </Field>
        <Field label="Fecha"><Input type="date" value={f.due_date} onChange={(e) => set({ due_date: e.target.value })} /></Field>
        <Field label="Categoría">
          <Input list="casa-task-cats" value={f.category} placeholder="Papeles, arreglos…" onChange={(e) => set({ category: e.target.value })} />
          <datalist id="casa-task-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label="Quién" full><PersonPicker value={f.assigned_to} onChange={(v) => set({ assigned_to: v })} /></Field>
        <Field label="Notas" full><Textarea rows={3} value={f.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
      </div>
    </Sheet>
  )
}
