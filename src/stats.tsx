import { LineChart, Line as RLine, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { useState } from 'react'
import { Day, Exercise, Session } from './routine'

export type Body = { weights: { date: string; kg: number }[]; step: number }
const sets = (s: Session, name: string) => s.exercises.filter(e => e.name === name).flatMap(e => e.log).filter(l => l.done)

/** Double progression: top of range with 1+ reps left, two sessions running */
export function suggest(history: Session[], e: Exercise, step: number): { text: string; kg?: string } | null {
  const three = history.map(s => sets(s, e.name)).filter(l => l.length).slice(0, 3)
  const top3 = three.map(l => Math.max(...l.map(x => +x.kg || 0))), reps = three.map(l => l.reduce((t, x) => t + +x.reps, 0))
  if (three.length === 3 && top3.every(k => k === top3[0]) && reps[0] <= reps[2] && three[0].some(x => x.rir === '0'))
    return { text: 'Stalled for 3 sessions. Try a lighter week or an easier variation.' }
  const last = history.map(s => sets(s, e.name)).filter(l => l.length).slice(0, 2)
  const top = Number(e.target.split(' ')[0].match(/\d+/g)?.pop())
  if (last.length < 2 || !top) return null
  if (!last.every(l => l.length >= e.sets && l.every(x => +x.reps >= top && x.rir !== '' && x.rir !== '0'))) return null
  const kg = Math.max(...last[0].map(x => +x.kg || 0))
  return kg ? { text: `Ready for ${kg + step} kg`, kg: String(kg + step) } : { text: 'Ready for more reps' }
}

function records(done: Session[]) {
  const best: Record<string, { kg: number; reps: number }> = {}
  done.forEach(s => s.exercises.forEach(e => e.log.filter(l => l.done).forEach(l => {
    const b = best[e.name], kg = +l.kg || 0, reps = +l.reps || 0
    if (!b || kg > b.kg || (kg === b.kg && reps > b.reps)) best[e.name] = { kg, reps }
  })))
  return Object.entries(best)
}

function Line({ points, label, labels, avg }: { points: number[]; label: string; labels?: string[]; avg?: boolean }) {
  if (points.length < 2) return <p className="text-sm">Log two entries to see a trend.</p>
  const data = points.map((v, k) => { const w = points.slice(Math.max(0, k - 6), k + 1); return { x: labels?.[k] ?? String(k + 1), v, a: +(w.reduce((t, n) => t + n, 0) / w.length).toFixed(1) } })
  return <><p className="text-sm">{label}{avg && ' (dashed: average of last 7 entries)'}</p>
    <ResponsiveContainer width="100%" height={180}><LineChart data={data}><XAxis dataKey="x" fontSize={11} /><YAxis width={34} fontSize={11} domain={['auto', 'auto']} /><Tooltip />
      <RLine dataKey="v" name={label} stroke="#426B53" strokeWidth={2} />{avg && <RLine dataKey="a" name="Average" stroke="#D6A45D" strokeDasharray="4 3" dot={false} />}</LineChart></ResponsiveContainer></>
}

function summary(rows: { key: string; value: number }[]) {
  const g: Record<string, number[]> = {}
  rows.forEach(r => (g[r.key] ??= []).push(r.value))
  return Object.entries(g).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 4)
}
const weekOf = (t: string | number) => { const d = new Date(t); d.setDate(d.getDate() - ((d.getDay() + 1) % 7)); return d.toLocaleDateString('en-CA') }
const monthOf = (t: string | number) => new Date(t).toLocaleDateString('en-CA').slice(0, 7)

export function Dashboard({ done, days, body, week, go }: { done: Session[]; days: Day[]; body: Body; week: number; go: () => void }) {
  const kg = body.weights[body.weights.length - 1]?.kg
  const count = done.filter(s => s.date >= week).length
  const next = days[(days.findIndex(d => d.name === done[0]?.day) + 1) % days.length]
  return <div className="grid md:grid-cols-2 gap-4">
    <section className="card"><h2>Body weight</h2><p className="big">{kg ?? '–'} kg</p>
      <progress className="w-full accent-[#426B53]" max={60} value={kg ?? 0} /><p className="text-sm">Target 60 kg</p></section>
    <section className="card"><h2>This week</h2><p className="big">{count} of {days.length}</p><p className="text-sm">{done.length} workouts in total</p></section>
    {next && <section className="card"><h2>Next workout</h2><p className="mb-2">{next.name}</p><button className="btn main" onClick={go}>Go to workout</button></section>}
    <section className="card"><h2>Recent workouts</h2>{done.slice(0, 3).map(s => <p key={s.id}>{new Date(s.date).toLocaleDateString()}: {s.day}</p>)}{!done.length && <p>Finish a workout to see it here.</p>}</section>
  </div>
}

export function Progress({ done, days, body, save }: { days: Day[]; done: Session[]; body: Body; save: (b: Body) => void }) {
  const today = new Date().toLocaleDateString('en-CA')
  const [date, setDate] = useState(today), [kg, setKg] = useState(''), [name, setName] = useState('')
  const all = records(done), chosen = name || all[0]?.[0]
  const put = (weights: Body['weights']) => save({ ...body, weights: weights.sort((a, b) => a.date.localeCompare(b.date)) })
  return <>
    <section className="card space-y-2"><h2>Body weight</h2>
      <div className="flex gap-2"><input type="date" aria-label="Date" value={date} onChange={e => setDate(e.target.value)} />
        <input inputMode="decimal" placeholder="kg" value={kg} onChange={e => setKg(e.target.value)} />
        <button className="btn main" disabled={!date || !(+kg > 0)} onClick={() => { put([...body.weights.filter(w => w.date !== date), { date, kg: +kg }]); setKg('') }}>Save</button></div>
      <Line avg label="Weight (kg)" labels={body.weights.map(w => w.date.slice(5))} points={body.weights.map(w => w.kg)} />
      {([['Week of', weekOf], ['Month', monthOf]] as const).map(([t, f]) => summary(body.weights.map(w => ({ key: f(w.date), value: w.kg }))).map(([k, v]) =>
        <p key={t + k} className="text-sm">{t} {k}: average {(v.reduce((a, n) => a + n, 0) / v.length).toFixed(1)} kg</p>))}
      {body.weights.slice(-5).reverse().map(w => <p key={w.date} className="text-sm">{w.date}: {w.kg} kg <button className="underline ml-2" onClick={() => { setDate(w.date); setKg(String(w.kg)) }}>Edit</button> <button className="underline ml-2" onClick={() => put(body.weights.filter(x => x !== w))}>Delete</button></p>)}
    </section>
    {chosen && <section className="card space-y-2"><h2>Strength</h2>
      <select aria-label="Exercise" value={chosen} onChange={e => setName(e.target.value)}>{all.map(([n]) => <option key={n}>{n}</option>)}</select>
      <Line label="Best set (kg, or reps if unweighted)" points={[...done].reverse().map(s => sets(s, chosen)).filter(l => l.length).map(l => Math.max(...l.map(x => +x.kg || 0)) || Math.max(...l.map(x => +x.reps)))} />
      <Line label="Total reps per session" points={[...done].reverse().map(s => sets(s, chosen)).filter(l => l.length).map(l => l.reduce((t, x) => t + +x.reps, 0))} />
      {done.filter(s => sets(s, chosen).length).slice(0, 6).map(s => <p key={s.id} className="text-sm">{new Date(s.date).toLocaleDateString()}: {sets(s, chosen).map(l => `${l.kg || 'BW'} × ${l.reps}`).join(', ')}</p>)}
      <h2>Personal records</h2>{all.map(([n, b]) => <p key={n} className="text-sm">{n}: {b.kg ? `${b.kg} kg × ` : ''}{b.reps}</p>)}
    </section>}
    <section className="card"><h2>Last 5 weeks</h2><div className="grid grid-cols-7 gap-1 mt-2">{Array.from({ length: 35 }, (_, k) => {
      const d = new Date(); d.setDate(d.getDate() - 34 + k)
      const on = done.some(s => new Date(s.date).toDateString() === d.toDateString())
      // Missed: a scheduled weekday in the past, after your first workout, with nothing done
      const missed = !on && k < 34 && done.length > 0 && d.getTime() > done[done.length - 1].date && days.some(x => x.weekday === d.getDay())
      return <span key={k} title={d.toDateString()} className={`rounded text-center text-xs py-2 ${on ? 'main' : missed ? 'bg-[#C87570] text-white' : 'card !p-0 !py-2'}`}>{d.getDate()}</span>
    })}</div><p className="text-sm mt-2">{done.filter(s => s.date > Date.now() - 30 * 864e5).length} workouts in the last 30 days. Red: missed scheduled day.</p>
      {([['Week of', weekOf], ['Month', monthOf]] as const).map(([t, f]) => summary(done.map(s => ({ key: f(s.date), value: s.exercises.reduce((n, e) => n + e.log.filter(l => l.done).length, 0) }))).map(([k, v]) =>
        <p key={t + k} className="text-sm">{t} {k}: {v.length} workouts, {v.reduce((a, n) => a + n, 0)} sets</p>))}</section>
    <h2>History</h2>
  </>
}

// Primary muscles | secondary muscles
export const MAP: Record<string, string> = {
  'Goblet squat': 'Quads,Glutes|Core', 'Incline DB chest press': 'Chest|Shoulders,Triceps', 'Single-arm DB row': 'Back|Biceps,Forearms',
  'DB lateral raises': 'Shoulders|', 'DB bicep curls': 'Biceps|Forearms', 'Standing calf raises': 'Calves|', 'Plank': 'Core|Shoulders',
  'DB Romanian deadlift': 'Hamstrings,Glutes|Back,Forearms', 'Pull-ups': 'Back|Biceps,Forearms', 'Flat DB chest press': 'Chest|Shoulders,Triceps',
  'Seated DB shoulder press': 'Shoulders|Triceps', 'Overhead DB triceps extension': 'Triceps|', 'Reverse DB curls': 'Forearms|Biceps',
  'Reverse crunches': 'Core|', 'Bodyweight split squats': 'Quads,Glutes|Hamstrings', 'Barbell hip thrust': 'Glutes|Hamstrings', 'YTW raises': 'Shoulders,Back|',
}
// muscle, x, y, width, height; front figure around x=60, back around x=200
const SHAPES: [string, number, number, number, number][] = [
  ['Shoulders',27,42,18,18],['Shoulders',75,42,18,18],['Chest',46,45,28,24],['Biceps',24,62,14,34],['Biceps',82,62,14,34],['Forearms',20,99,13,38],['Forearms',87,99,13,38],['Core',48,72,24,50],['Quads',41,126,18,66],['Quads',61,126,18,66],
  ['Shoulders',167,42,18,18],['Shoulders',215,42,18,18],['Back',186,45,28,66],['Triceps',164,62,14,34],['Triceps',222,62,14,34],['Forearms',160,99,13,38],['Forearms',227,99,13,38],['Glutes',184,113,32,28],['Hamstrings',181,144,18,50],['Hamstrings',201,144,18,50],['Calves',183,198,15,48],['Calves',202,198,15,48],
]

export function Anatomy({ done }: { done: Session[] }) {
  const [pick, setPick] = useState('Chest'), [period, setPeriod] = useState(7), [ex, setEx] = useState('')
  const weight = (name: string, m: string) => { const [p = '', q = ''] = (MAP[name] ?? '').split('|'); return p.split(',').includes(m) ? 1 : q.split(',').includes(m) ? 0.5 : 0 }
  const volume = (s: Session, m: string) => s.exercises.reduce((t, e) => t + weight(e.name, m) * e.log.filter(l => l.done).length, 0)
  const week = (m: string) => done.filter(s => s.date > Date.now() - period * 864e5).reduce((t, s) => t + volume(s, m), 0)
  const color = (v: number) => !v ? '#a8aca6' : v < 4 ? '#D6A45D' : v < 10 ? '#6f9a7d' : '#2f5340'
  const trained = done.filter(s => volume(s, pick))
  const names = [...new Set(SHAPES.map(x => x[0]))]
  return <div className="grid md:grid-cols-2 gap-4">
    <section className="card md:col-span-2"><h2>Sets per muscle</h2><div className="flex gap-2 my-2">
      <select aria-label="Period" value={period} onChange={e => setPeriod(+e.target.value)}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option></select>
      <select aria-label="Highlight exercise" value={ex} onChange={e => setEx(e.target.value)}><option value="">Show training volume</option>{Object.keys(MAP).map(n => <option key={n}>{n}</option>)}</select></div>{names.map(m => <div key={m} className="flex items-center gap-2 text-sm">
      <span className="w-24">{m}</span><span className="h-3 rounded" style={{ width: `${Math.min(week(m), 20) * 3}%`, background: color(week(m)) }} />{week(m)} sets, {done.filter(s => s.date > Date.now() - period * 864e5 && volume(s, m)).length}×</div>)}</section>
    <section className="card">
      <svg viewBox="0 0 260 260" className="w-full max-h-[60vh]">
        {[60, 200].map(c => <path key={c} fill="var(--line)" d={`M${c-9} 34L${c-34} 45L${c-42} 100L${c-44} 142L${c-35} 142L${c-23} 82L${c-17} 112L${c-21} 135L${c-20} 195L${c-17} 250L${c-5} 250L${c-2} 150L${c+2} 150L${c+5} 250L${c+17} 250L${c+20} 195L${c+21} 135L${c+17} 112L${c+23} 82L${c+35} 142L${c+44} 142L${c+42} 100L${c+34} 45L${c+9} 34Z`} />)}
        {[60, 200].map(x => <circle key={x} cx={x} cy={22} r={14} fill="#a8aca6" />)}
        {SHAPES.map(([m, x, y, w, h], i) => <ellipse key={i} cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} fill={ex ? ['#a8aca6', '#B7CE9B', '#2f5340'][weight(ex, m) * 2] : color(week(m) * 7 / period)} stroke={m === pick ? 'var(--ink)' : 'none'} strokeWidth={2}
          role="button" tabIndex={0} aria-label={m} onClick={() => setPick(m)} onKeyDown={e => e.key === 'Enter' && setPick(m)} />)}
        <text x={60} y={258} textAnchor="middle" fontSize={11} fill="currentColor">Front</text><text x={200} y={258} textAnchor="middle" fontSize={11} fill="currentColor">Back</text>
      </svg>
      <p className="text-sm">Weekly average. Grey: none. Amber: under 4 sets. Green: 4 or more. Dark green: 10 or more. When highlighting an exercise, dark is primary and lime is secondary.</p>
    </section>
    <section className="card"><h2>{pick}</h2><p className="big">{week(pick)} sets</p><p className="text-sm">In the last {period} days</p>
      <p>{trained.filter(s => s.date > Date.now() - 7 * 864e5).length} sessions this week. Last trained: {trained[0] ? new Date(trained[0].date).toLocaleDateString() : 'never'}.</p>
      <h2 className="mt-3">Exercises</h2>{Object.keys(MAP).filter(n => weight(n, pick)).map(n => <p key={n} className="text-sm">{n} ({weight(n, pick) === 1 ? 'primary' : 'secondary'})</p>)}
      <h2 className="mt-3">History</h2>{trained.slice(0, 5).map(s => <p key={s.id} className="text-sm">{new Date(s.date).toLocaleDateString()}: {volume(s, pick)} sets</p>)}
    </section>
  </div>
}
