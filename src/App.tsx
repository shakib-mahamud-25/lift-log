import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth'
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, onSnapshot, setDoc, deleteDoc } from 'firebase/firestore'
import { DEFAULT, Day, Session, SetLog } from './data'
import './index.css'
import { Anatomy, Progress, Weight, MUSCLES, advice } from './extra'
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js')

const env = import.meta.env
const app = initializeApp({ apiKey: env.VITE_FIREBASE_API_KEY, authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID, appId: env.VITE_FIREBASE_APP_ID })
const auth = getAuth(app)
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
const date = (t: number) => new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })

function Root() {
  const [user, setUser] = useState<User | null>()
  useEffect(() => onAuthStateChanged(auth, setUser), [])
  if (user === undefined) return <p className="p-6">Loading…</p>
  if (!user) return (
    <main className="mx-auto max-w-sm p-8 space-y-4"><h1>Lift Log</h1><p>Sign in to keep your workouts synced.</p>
      <button className="btn primary" onClick={() => signInWithPopup(auth, new GoogleAuthProvider()).catch(e => alert(e.message))}>Sign in with Google</button></main>)
  return <Main key={user.uid} uid={user.uid} />
}

function Main({ uid }: { uid: string }) {
  const [tab, setTab] = useState('Home')
  const [routine, setRoutine] = useState<Day[]>(DEFAULT)
  const [sessions, setSessions] = useState<Session[]>([])
  const [draft, setDraft] = useState<Session | null>(null)
  const [rest, setRest] = useState(0)
  const [weights, setWeights] = useState<Weight[]>([])
  const [target, setTarget] = useState(60)
  const profileRef = doc(db, 'users', uid, 'meta', 'profile')
  useEffect(() => onSnapshot(profileRef, s => s.exists() && setTarget(s.data().target)), [uid])
  useEffect(() => onSnapshot(collection(db, 'users', uid, 'weights'), q => setWeights(q.docs.map(d => d.data() as Weight).sort((a, b) => a.date.localeCompare(b.date)))), [uid])
  const addWeight = (w: Weight) => setDoc(doc(db, 'users', uid, 'weights', w.date), w)
  const download = (name: string, text: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text])); a.download = name; a.click() }
  const csv = () => [['date','day','exercise','set','kg','reps'], ...done.flatMap(s => s.exercises.flatMap(e => e.log.filter(l => l.done).map((l, i) => [new Date(s.startedAt).toISOString(), s.day, e.name, i + 1, l.kg, l.reps])))]
    .map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
  const restore = async (f?: File) => { if (!f) return
    try { const data = JSON.parse(await f.text())
      if (!confirm('Import this backup? Matching records will be overwritten.')) return
      data.sessions.forEach((x: Session) => setDoc(doc(db, 'users', uid, 'sessions', x.id), x))
      data.weights.forEach(addWeight); saveRoutine(data.routine); setDoc(profileRef, { target: data.target })
    } catch { alert('That file is not a Lift Log backup.') } }
  const routineRef = doc(db, 'users', uid, 'meta', 'routine')

  useEffect(() => onSnapshot(routineRef, s => s.exists() && setRoutine(s.data().days)), [uid])
  useEffect(() => onSnapshot(collection(db, 'users', uid, 'sessions'),
    q => setSessions(q.docs.map(d => d.data() as Session).sort((a, b) => b.startedAt - a.startedAt))), [uid])
  useEffect(() => { if (rest > 0) { const t = setTimeout(() => setRest(rest - 1), 1000); return () => clearTimeout(t) } }, [rest])

  const active = draft ?? sessions.find(s => s.status === 'active')
  const done = sessions.filter(s => s.status === 'done')
  const week = done.filter(s => Date.now() - s.startedAt < 7 * 864e5).length
  const next = routine.length ? (routine.findIndex(d => d.title === done[0]?.day) + 1) % routine.length : 0

  // Writes are not awaited, so logging keeps working offline.
  const save = (s: Session) => { setDraft(s.status === 'active' ? s : null); setDoc(doc(db, 'users', uid, 'sessions', s.id), s) }
  const saveRoutine = (days: Day[]) => { setRoutine(days); setDoc(routineRef, { days }) }
  const previous = (name: string) => done.flatMap(s => s.exercises.filter(e => e.name === name && e.log.some(l => l.done))
    .map(e => e.log.filter(l => l.done)))[0]

  const start = (day: Day, status: Session['status'] = 'active') => {
    save({ id: crypto.randomUUID(), day: day.title, startedAt: Date.now(), status, note: '',
      exercises: day.exercises.map(e => { const p = previous(e.name)
        return { ...e, log: Array.from({ length: e.sets }, (_, i) => ({ kg: p?.[i]?.kg ?? '', reps: p?.[i]?.reps ?? '', done: false })) } }) })
    if (status === 'active') setTab('Workout')
  }
  const setLog = (i: number, log: SetLog[]) => active && save({ ...active, exercises: active.exercises.map((e, x) => x === i ? { ...e, log } : e) })

  return (
    <div className="mx-auto max-w-3xl p-4 pb-28 md:pl-48 space-y-4">
      <h1>{tab === 'Home' ? 'Lift Log' : tab}</h1>

      {tab === 'Home' && <>
        <div className="grid grid-cols-2 gap-3">
          <div className="card"><div className="big text-4xl">{week}/{routine.length}</div>Workouts in the last 7 days</div>
          <div className="card"><div className="big text-4xl">{done.length}</div>Workouts completed</div>
          <div className="card col-span-2"><div className="big text-4xl">{weights.at(-1)?.kg ?? '–'} / {target} kg</div>Current and target body weight</div>
        </div>
        {active ? <button className="btn primary w-full" onClick={() => setTab('Workout')}>Resume {active.day}</button>
          : routine[next] && <div className="card"><h2>Next: {routine[next].title}</h2>
            <button className="btn primary mt-3" onClick={() => start(routine[next])}>Start workout</button></div>}
      </>}

      {tab === 'Workout' && (!active ? routine.map((d, i) => (
        <div className="card" key={i}><h2>{d.title}</h2><p className="my-2 text-sm">{d.exercises.map(e => e.name).join(', ')}</p>
          <button className="btn primary mr-2" onClick={() => start(d)}>Start</button>
          <button className="btn" onClick={() => start(d, 'skipped')}>Skip</button></div>
      )) : <>
        <h2>{active.day}</h2>
        {active.exercises.map((e, i) => { const p = previous(e.name); return (
          <div className="card space-y-2" key={i}>
            <h2>{e.name}</h2>
            <p className="text-sm">{e.muscle}, target {e.sets} × {e.reps}<br />Last time: {p ? p.map(l => `${l.kg || 'BW'} × ${l.reps}`).join(', ') : 'no record yet'}</p>
            {(() => { const a = advice(e, done); return a && <p className="text-sm">{a.text} {a.kg && <button className="btn" onClick={() => setLog(i, e.log.map(l => l.done ? l : { ...l, kg: String(a.kg) }))}>Use {a.kg} kg</button>}</p> })()}
            {e.log.map((l, j) => { const edit = (c: Partial<SetLog>) => setLog(i, e.log.map((o, x) => x === j ? { ...o, ...c } : o)); return (
              <div className="flex gap-2 items-center" key={j}>
                <span className="w-5">{j + 1}</span>
                <input aria-label="Weight in kg" inputMode="decimal" placeholder="kg" value={l.kg} onChange={v => edit({ kg: v.target.value })} />
                <input aria-label="Reps or seconds" inputMode="numeric" placeholder={e.reps.includes('sec') ? 'sec' : 'reps'} value={l.reps} onChange={v => edit({ reps: v.target.value })} />
                <button className={`btn ${l.done ? 'primary' : ''}`} disabled={!l.reps} aria-pressed={l.done}
                  onClick={() => { edit({ done: !l.done }); if (!l.done) setRest(90) }}>✓</button>
              </div>) })}
            <button className="btn text-sm mr-2" onClick={() => setLog(i, [...e.log, { kg: e.log.at(-1)?.kg ?? '', reps: '', done: false }])}>Add set</button>
            <button className="btn text-sm" onClick={() => setLog(i, e.log.slice(0, -1))}>Remove set</button>
          </div>) })}
        <input placeholder="Session notes" value={active.note} onChange={v => save({ ...active, note: v.target.value })} />
        <button className="btn primary w-full" onClick={() => { if (confirm('Finish this workout?')) { save({ ...active, status: 'done' }); setRest(0); setTab('History') } }}>Finish workout</button>
      </>)}

      {tab === 'History' && (sessions.length === 0 ? <p>Finish a workout and it will appear here.</p> :
        sessions.filter(s => s.status !== 'active').map(s => (
          <details className="card" key={s.id}><summary className="font-semibold">{date(s.startedAt)}, {s.day}{s.status === 'skipped' && ' (skipped)'}</summary>
            {s.status === 'done' && s.exercises.map((e, i) => <p className="mt-2 text-sm" key={i}><b>{e.name}</b>: {e.log.filter(l => l.done).map(l => `${l.kg || 'BW'} × ${l.reps}`).join(', ') || 'not done'}</p>)}
            {s.note && <p className="mt-2 text-sm">Note: {s.note}</p>}
          </details>)))}

      {tab === 'Anatomy' && <Anatomy sessions={done} />}
      {tab === 'Progress' && <Progress sessions={sessions} weights={weights} target={target} onAdd={addWeight}
        onDelete={d => deleteDoc(doc(db, 'users', uid, 'weights', d))} onTarget={n => { setTarget(n); setDoc(profileRef, { target: n }) }} />}

      {tab === 'Routine' && <>
        {routine.map((d, i) => { const put = (ex: Day['exercises']) => saveRoutine(routine.map((o, x) => x === i ? { ...o, exercises: ex } : o)); return (
          <div className="card space-y-2" key={i}><input aria-label="Day name" value={d.title} onChange={v => saveRoutine(routine.map((o, x) => x === i ? { ...o, title: v.target.value } : o))} />
            {d.exercises.map((e, j) => { const edit = (c: object) => put(d.exercises.map((o, x) => x === j ? { ...o, ...c } : o)); return (
              <div className="grid grid-cols-[1fr_3.5rem_5rem_auto_auto] gap-1" key={j}>
                <input aria-label="Exercise" value={e.name} onChange={v => edit({ name: v.target.value })} />
                <input aria-label="Sets" type="number" min={1} value={e.sets} onChange={v => edit({ sets: Math.max(1, +v.target.value) })} />
                <input aria-label="Reps" value={e.reps} onChange={v => edit({ reps: v.target.value })} />
                <button className="btn" aria-label="Move up" disabled={!j} onClick={() => { const c = [...d.exercises]; [c[j - 1], c[j]] = [c[j], c[j - 1]]; put(c) }}>↑</button>
                <button className="btn" aria-label="Remove" onClick={() => put(d.exercises.filter((_, x) => x !== j))}>×</button>
                <select className="btn col-span-2" aria-label="Primary muscle" value={e.muscle} onChange={v => edit({ muscle: v.target.value })}>{[...new Set([e.muscle, ...MUSCLES])].map(m => <option key={m}>{m}</option>)}</select>
                <label className="col-span-3 flex items-center gap-1 text-xs">Step kg<input type="number" step="0.5" value={(e as { step?: number }).step ?? 2} onChange={v => edit({ step: +v.target.value })} /></label>
              </div>) })}
            <button className="btn" onClick={() => put([...d.exercises, { name: 'New exercise', muscle: 'Other', sets: 2, reps: '12' }])}>Add exercise</button>
          </div>) })}
        <button className="btn" onClick={() => saveRoutine([...routine, { title: `Day ${routine.length + 1}`, exercises: [] }])}>Add workout day</button>
        <div className="card space-y-2"><h2>Your data</h2>
          <button className="btn mr-2" onClick={() => download('liftlog.json', JSON.stringify({ sessions, weights, routine, target }))}>Export JSON</button>
          <button className="btn" onClick={() => download('liftlog.csv', csv())}>Export CSV</button>
          <label className="block text-sm">Import JSON backup<input type="file" accept=".json" onChange={v => restore(v.target.files?.[0])} /></label></div>
        <button className="btn" onClick={() => signOut(auth)}>Sign out</button>
      </>}

      {rest > 0 && <button className="btn primary fixed bottom-20 right-4" onClick={() => setRest(0)}>Rest {rest}s, tap to skip</button>}
      <nav className="fixed bottom-0 inset-x-0 flex justify-around overflow-x-auto text-xs md:text-base md:right-auto md:top-0 md:w-44 md:flex-col md:justify-start md:gap-2 border-t border-(--line) bg-(--card) p-2">
        {['Home', 'Workout', 'Anatomy', 'Progress', 'History', 'Routine'].map(t => <button key={t} className={`btn ${tab === t ? 'primary' : ''}`} onClick={() => setTab(t)}>{t}</button>)}
      </nav>
    </div>)
}

createRoot(document.getElementById('root')!).render(<StrictMode><Root /></StrictMode>)
