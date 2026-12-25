import { useEffect, useState } from 'react'
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, User } from 'firebase/auth'
import { collection, deleteDoc, doc, onSnapshot, orderBy, query, setDoc } from 'firebase/firestore'
import { auth, db } from './firebase'
import { DEFAULT, Day, Session, SetLog, newSession, previous } from './routine'
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth'

const fail = (e: Error) => alert(e.message)

export default function App() {
  const [user, setUser] = useState<User | null | undefined>()
  useEffect(() => onAuthStateChanged(auth, setUser), [])
  if (user === undefined) return <p className="p-6">Loading</p>
  return <main className="max-w-xl mx-auto p-4 space-y-4">{user ? <Home key={user.uid} uid={user.uid} /> : <Login />}</main>
}

function Login() {
  const [email, setEmail] = useState(''), [pw, setPw] = useState('')
  return <><h1>Lift Log</h1>
    <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
    <input type="password" placeholder="Password (6+ characters)" value={pw} onChange={e => setPw(e.target.value)} />
    <div className="flex gap-2">
      <button className="btn main" onClick={() => signInWithEmailAndPassword(auth, email, pw).catch(fail)}>Sign in</button>
      <button className="btn" onClick={() => createUserWithEmailAndPassword(auth, email, pw).catch(fail)}>Create account</button>
      <button className="btn" onClick={() => signInWithPopup(auth, new GoogleAuthProvider()).catch(fail)}>Google</button>
    </div></>
}

function Home({ uid }: { uid: string }) {
  const [sessions, setSessions] = useState<Session[]>()
  const [days, setDays] = useState<Day[]>(DEFAULT)
  const [pending, setPending] = useState(false)
  const [tab, setTab] = useState<'Workout' | 'History' | 'Routine'>('Workout')
  const ref = (id: string) => doc(db, 'users', uid, 'sessions', id)
  const routineRef = doc(db, 'users', uid, 'meta', 'routine')
  useEffect(() => {
    const a = onSnapshot(query(collection(db, 'users', uid, 'sessions'), orderBy('date', 'desc')), { includeMetadataChanges: true },
      s => { setSessions(s.docs.map(d => d.data() as Session)); setPending(s.metadata.hasPendingWrites) }, fail)
    const b = onSnapshot(routineRef, d => d.exists() && setDays(d.data().days), fail)
    return () => { a(); b() }
  }, [uid])
  if (!sessions) return <p>Loading your workouts</p>
  // Not awaited: offline writes only resolve after the server confirms them
  const save = (s: Session) => void setDoc(ref(s.id), s).catch(fail)
  const active = sessions.find(s => s.status === 'active')
  const monday = new Date(); monday.setHours(0,0,0,0); monday.setDate(monday.getDate() - ((monday.getDay() + 1) % 7)) // week starts Saturday
  const done = sessions.filter(s => s.status === 'done')

  return <>
    <header className="flex justify-between items-center"><h1>Lift Log</h1>
      <button className="text-sm underline" onClick={() => signOut(auth)}>Sign out</button></header>
    <p>{done.filter(s => s.date >= +monday).length} of {days.length} workouts this week, {done.length} in total. {pending ? 'Waiting to sync.' : ''}</p>
    <nav className="flex gap-2">{(['Workout','History','Routine'] as const).map(t =>
      <button key={t} className={`btn ${tab === t ? 'main' : ''}`} onClick={() => setTab(t)}>{t}</button>)}</nav>

    {tab === 'Workout' && (active
      ? <Workout key={active.id} initial={active} history={done} save={save} discard={() => void deleteDoc(ref(active.id))} />
      : days.map(d => <section key={d.name} className="bg-white rounded-lg p-4 space-y-2">
          <h2>{d.name}</h2><p className="text-sm">{d.exercises.map(e => e.name).join(', ')}</p>
          <button className="btn main mr-2" onClick={() => save(newSession(d, done))}>Start</button>
          <button className="btn" onClick={() => save({ ...newSession(d, done), status: 'skipped' })}>Skip</button>
        </section>))}

    {tab === 'History' && (sessions.filter(s => s.status !== 'active').map(s =>
      <details key={s.id} className="bg-white rounded-lg p-3">
        <summary>{new Date(s.date).toLocaleDateString()}: {s.day} {s.status === 'skipped' && '(skipped)'}</summary>
        {s.status === 'done' && s.exercises.map((e, i) => <p key={i} className="text-sm mt-2"><b>{e.name}</b><br />
          {e.log.filter(l => l.done).map(l => `${l.kg ? l.kg + ' kg × ' : ''}${l.reps}`).join(', ') || 'No sets logged'}</p>)}
        {s.note && <p className="text-sm mt-2">{s.note}</p>}
      </details>))}

    {tab === 'Routine' && <Routine initial={days} save={d => { void setDoc(routineRef, { days: d }).catch(fail); setTab('Workout') }} />}
  </>
}

function Workout({ initial, history, save, discard }: { initial: Session; history: Session[]; save: (s: Session) => void; discard: () => void }) {
  const [s, setS] = useState(initial)
  const [rest, setRest] = useState(0)
  useEffect(() => { if (rest > 0) { const t = setTimeout(() => setRest(rest - 1), 1000); return () => clearTimeout(t) } }, [rest])
  const update = (next: Session) => { setS(next); save(next) }
  const setLog = (i: number, j: number, patch: Partial<SetLog>) => update({ ...s, exercises: s.exercises.map((e, a) =>
    a !== i ? e : { ...e, log: e.log.map((l, b) => b === j ? { ...l, ...patch } : l) }) })
  return <>
    <h2>{s.day}</h2>
    {s.exercises.map((e, i) => <section key={i} className="bg-white rounded-lg p-3 space-y-2">
      <h2>{e.name}</h2>
      <p className="text-sm">{e.sets} × {e.target}. Last time: {previous(history, e.name).map(l => `${l.kg ? l.kg + ' kg × ' : ''}${l.reps}`).join(', ') || 'none'}</p>
      {e.log.map((l, j) => <div key={j} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
        <input inputMode="decimal" placeholder="kg" aria-label="Weight in kg" value={l.kg} onChange={v => setLog(i, j, { kg: v.target.value })} />
        <input inputMode="numeric" placeholder={e.target.includes('sec') ? 'sec' : 'reps'} aria-label="Reps or seconds" value={l.reps} onChange={v => setLog(i, j, { reps: v.target.value })} />
        <select aria-label="Reps left in reserve" value={l.rir} onChange={v => setLog(i, j, { rir: v.target.value })}>
          <option value="">Left?</option><option>0</option><option>1</option><option>2</option><option>3+</option></select>
        <button className={`btn ${l.done ? 'done' : ''}`} disabled={!l.done && !l.reps} onClick={() => { setLog(i, j, { done: !l.done }); if (!l.done) setRest(90) }}>{l.done ? '✓' : 'Log'}</button>
      </div>)}
    </section>)}
    <input placeholder="Session note" value={s.note} onChange={e => update({ ...s, note: e.target.value })} />
    <div className="flex gap-2 pb-16">
      <button className="btn main" onClick={() => save({ ...s, status: 'done' })}>Finish workout</button>
      <button className="btn" onClick={() => confirm('Delete this workout?') && discard()}>Discard</button>
    </div>
    {rest > 0 && <button className="btn done fixed bottom-4 right-4" onClick={() => setRest(0)}>Rest {rest}s. Tap to skip</button>}
  </>
}

function Routine({ initial, save }: { initial: Day[]; save: (d: Day[]) => void }) {
  const [days, setDays] = useState(initial)
  const edit = (i: number, f: (d: Day) => void) => { const n = structuredClone(days); f(n[i]); setDays(n) }
  return <>{days.map((d, i) => <section key={i} className="space-y-2">
    <input aria-label="Day name" value={d.name} onChange={v => edit(i, x => { x.name = v.target.value })} />
    {d.exercises.map((e, j) => <div key={j} className="grid grid-cols-[3fr_1fr_2fr_auto_auto] gap-1">
      <input aria-label="Exercise" value={e.name} onChange={v => edit(i, x => { x.exercises[j].name = v.target.value })} />
      <input aria-label="Sets" type="number" min="1" max="10" value={e.sets} onChange={v => edit(i, x => { x.exercises[j].sets = Math.min(10, Math.max(1, +v.target.value)) })} />
      <input aria-label="Rep target" value={e.target} onChange={v => edit(i, x => { x.exercises[j].target = v.target.value })} />
      <button aria-label="Move up" disabled={!j} onClick={() => edit(i, x => { x.exercises.splice(j - 1, 0, ...x.exercises.splice(j, 1)) })}>↑</button>
      <button aria-label="Remove" onClick={() => edit(i, x => { x.exercises.splice(j, 1) })}>✕</button>
    </div>)}
    <button className="btn" onClick={() => edit(i, x => { x.exercises.push({ name: 'New exercise', sets: 2, target: '12' }) })}>Add exercise</button>
  </section>)}
  <button className="btn main" onClick={() => save(days)}>Save routine</button></>
}
