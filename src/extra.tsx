import { useState } from 'react'
import { Plan, Session } from './data'

export const MUSCLES = ['Chest','Back','Shoulders','Biceps','Triceps','Forearms','Quadriceps','Hamstrings','Glutes','Calves','Core']
// Secondary muscles count as half a set.
const SECOND: [RegExp, string[]][] = [[/press/i, ['Triceps','Shoulders']], [/row|pull-up/i, ['Biceps','Forearms']],
  [/squat/i, ['Glutes','Core']], [/deadlift/i, ['Glutes','Back']], [/thrust/i, ['Hamstrings']], [/reverse.*curl/i, ['Biceps']], [/ytw/i, ['Back']]]
const secondary = (e: Plan) => (SECOND.find(([r]) => r.test(e.name))?.[1] ?? []).filter(m => m !== e.muscle)

export function advice(e: Plan & { step?: number }, history: Session[]) {
  const past = history.flatMap(s => s.exercises.filter(x => x.name === e.name).map(x => x.log.filter(l => l.done))).filter(l => l.length)
  if (!past.length) return null
  const top = Math.max(...(e.reps.match(/\d+/g) ?? ['0']).map(Number)), last = past[0]
  const score = (l: typeof last) => Math.max(...l.map(s => (+s.kg || 1) * (1 + +s.reps / 30)))
  const kg = Math.max(...last.map(s => +s.kg || 0))
  if (last.length >= e.sets && last.every(s => +s.reps >= top))
    return kg ? { kg: kg + (e.step ?? 2), text: `All sets reached ${top}. If form was good, try ${kg + (e.step ?? 2)} kg.` } : { text: `All sets reached ${top}. Try one more rep or a harder variation.` }
  if (past.length >= 4 && Math.max(...past.slice(0, 3).map(score)) <= Math.max(...past.slice(3).map(score)))
    return { text: 'No improvement in 3 sessions. Check rest and form, or lower the weight slightly.' }
  return { text: `Keep the weight and build towards ${top} on every set.` }
}

export function Line({ points }: { points: number[] }) {
  if (points.length < 2) return <p className="text-sm">Add at least two entries to see a chart.</p>
  const min = Math.min(...points), span = Math.max(...points) - min || 1
  return <figure><svg viewBox="0 0 300 100" className="w-full"><polyline fill="none" stroke="var(--green)" strokeWidth="2"
    points={points.map((p, i) => `${(i / (points.length - 1)) * 300},${95 - ((p - min) / span) * 90}`).join(' ')} /></svg>
    <figcaption className="text-xs">Low {min}, high {Math.max(...points)}, latest {points.at(-1)}</figcaption></figure>
}

const R = (m: string, x: number, y: number, w: number, h: number) => ({ m, x, y, w, h })
const pair = (m: string, x: number, y: number, w: number, h: number) => [R(m, x, y, w, h), R(m, 120 - x - w, y, w, h)]
const FRONT = [...pair('Shoulders',23,38,16,18), ...pair('Chest',40,42,19,22), R('Core',46,66,28,44), ...pair('Biceps',21,58,13,30), ...pair('Forearms',15,91,12,36), ...pair('Quadriceps',39,114,19,58), ...pair('Calves',41,180,14,48)]
const BACK = [...pair('Shoulders',23,38,16,18), R('Back',40,40,40,60), ...pair('Triceps',21,58,13,30), ...pair('Forearms',15,91,12,36), ...pair('Glutes',40,103,19,24), ...pair('Hamstrings',40,130,18,45), ...pair('Calves',41,180,15,48)]

export function Anatomy({ sessions }: { sessions: Session[] }) {
  const [days, setDays] = useState(7)
  const [pick, setPick] = useState('Chest')
  const recent = sessions.filter(s => Date.now() - s.startedAt < days * 864e5)
  const stats = (m: string, list: Session[]) => list.flatMap(s => s.exercises.flatMap(e => {
    const w = e.muscle === m ? 1 : secondary(e).includes(m) ? 0.5 : 0, n = e.log.filter(l => l.done).length
    return w && n ? [{ id: s.id, at: s.startedAt, name: e.name, sets: n * w, primary: w === 1 }] : [] }))
  const sum = (m: string) => stats(m, recent).reduce((a, r) => a + r.sets, 0)
  // Under 6 weighted sets a week is flagged as low: a rough guide, not a rule.
  const color = (m: string) => { const n = sum(m) * 7 / days; return !n ? '#a9ada6' : n < 6 ? '#D6A45D' : stats(m, recent).some(r => r.primary) ? '#2f5540' : '#426B53' }
  const all = stats(pick, sessions)
  return <>
    <div className="flex gap-2">{[7, 30].map(d => <button key={d} className={`btn ${days === d ? 'primary' : ''}`} onClick={() => setDays(d)}>{d} days</button>)}</div>
    <div className="card grid grid-cols-2 gap-2">{[FRONT, BACK].map((parts, i) => <figure key={i} className="text-center text-sm">
      <svg viewBox="0 0 120 235" className="w-full max-h-96"><circle cx="60" cy="20" r="14" fill="#a9ada6" />
        {parts.map((p, j) => <rect key={j} x={p.x} y={p.y} width={p.w} height={p.h} rx="7" fill={color(p.m)} stroke={pick === p.m ? 'var(--ink)' : 'var(--card)'} strokeWidth="2" onClick={() => setPick(p.m)} className="cursor-pointer"><title>{p.m}</title></rect>)}
      </svg><figcaption>{i ? 'Back' : 'Front'}</figcaption></figure>)}</div>
    <p className="text-sm">Grey: not trained. Amber: low. Green: trained (darker if a primary muscle).</p>
    <div className="card"><h2>{pick}</h2><p>{sum(pick)} weighted sets, {new Set(stats(pick, recent).map(r => r.id)).size} sessions in {days} days. Last trained: {all[0] ? new Date(all[0].at).toLocaleDateString() : 'never'}.</p>
      {all.slice(0, 8).map((r, i) => <p key={i} className="text-sm">{new Date(r.at).toLocaleDateString()}: {r.name}, {r.sets} sets ({r.primary ? 'primary' : 'secondary'})</p>)}</div>
    <div className="card">{MUSCLES.map(m => <button key={m} onClick={() => setPick(m)} className="flex w-full items-center gap-2 text-sm py-1"><span className="w-24 text-left">{m}</span>
      <span className="h-2 rounded" style={{ background: color(m), width: `${Math.min(60, sum(m) * 7 / days * 4)}%` }} />{sum(m)}</button>)}</div>
  </>
}

export type Weight = { date: string; kg: number }
const today = () => new Date().toLocaleDateString('en-CA')

export function Progress({ sessions, weights, target, onAdd, onDelete, onTarget }: { sessions: Session[]; weights: Weight[]; target: number
  onAdd: (w: Weight) => void; onDelete: (date: string) => void; onTarget: (n: number) => void }) {
  const [date, setDate] = useState(today()), [kg, setKg] = useState(''), [ex, setEx] = useState('')
  const done = sessions.filter(s => s.status === 'done')
  const names = [...new Set(done.flatMap(s => s.exercises.map(e => e.name)))]
  const best = (name: string, s: Session) => Math.max(0, ...s.exercises.filter(e => e.name === name).flatMap(e => e.log.filter(l => l.done).map(l => +l.kg || +l.reps)))
  const chosen = ex || names[0]
  const avg = (d: number) => { const l = weights.filter(w => Date.now() - Date.parse(w.date) < d * 864e5); return l.length ? (l.reduce((a, w) => a + w.kg, 0) / l.length).toFixed(1) : 'no data' }
  return <>
    <div className="card space-y-2"><h2>Body weight</h2><p>7-day average: {avg(7)}. 30-day average: {avg(30)}. Target: {target} kg.</p>
      <Line points={weights.map(w => w.kg)} />
      <div className="flex gap-2"><input type="date" aria-label="Date" value={date} onChange={e => setDate(e.target.value)} />
        <input inputMode="decimal" placeholder="kg" value={kg} onChange={e => setKg(e.target.value)} />
        <button className="btn primary" disabled={!(+kg > 0) || !date} onClick={() => { onAdd({ date, kg: +kg }); setKg('') }}>Save</button></div>
      {weights.slice(-10).reverse().map(w => <p key={w.date} className="flex justify-between text-sm">{w.date}: {w.kg} kg<button onClick={() => onDelete(w.date)}>Delete</button></p>)}
      <label className="flex items-center gap-2 text-sm">Target kg<input type="number" value={target} onChange={e => onTarget(+e.target.value)} /></label></div>
    <div className="card"><h2>Last 28 days</h2><div className="grid grid-cols-7 gap-1 mt-2">{Array.from({ length: 28 }, (_, i) => {
      const d = new Date(Date.now() - (27 - i) * 864e5), on = sessions.filter(s => new Date(s.startedAt).toDateString() === d.toDateString())
      const c = on.some(s => s.status === 'done') ? 'var(--green)' : on.some(s => s.status === 'skipped') ? '#D6A45D' : 'var(--line)'
      return <span key={i} title={d.toDateString()} className="h-8 rounded text-xs text-center leading-8" style={{ background: c }}>{d.getDate()}</span> })}</div></div>
    {chosen && <div className="card space-y-2"><h2>Exercise progress and records</h2>
      <select className="btn w-full" value={chosen} onChange={e => setEx(e.target.value)}>{names.map(n => <option key={n}>{n}</option>)}</select>
      <Line points={[...done].reverse().map(s => best(chosen, s)).filter(Boolean)} />
      {names.map(n => <p key={n} className="text-sm">{n}: best {Math.max(...done.map(s => best(n, s)))}</p>)}
      <p className="text-xs">Records show top weight in kg, or reps and seconds for unweighted exercises.</p></div>}
  </>
}
