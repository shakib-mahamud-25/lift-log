import { useEffect, useState } from 'react'
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, User, GoogleAuthProvider, signInWithPopup, sendPasswordResetEmail, deleteUser } from 'firebase/auth'
import { collection, deleteDoc, doc, onSnapshot, orderBy, query, setDoc } from 'firebase/firestore'
import { auth, db } from './firebase'
import { Dashboard, Progress, Anatomy, Body, suggest, MAP } from './stats'
import { Library, Tour, Lib } from './extra'
import { DEFAULT, Day, Session, SetLog, newSession, previous } from './routine'

const fail = (e: Error) => alert(e.message)

export default function App() {
  const [user, setUser] = useState<User | null | undefined>()
  useEffect(() => onAuthStateChanged(auth, setUser), [])
  if (user === undefined) return <p className="p-6">Loading</p>
  return <main className="max-w-5xl mx-auto p-4 pb-24 space-y-4 md:ml-[230px] md:p-8">{user ? <Home key={user.uid} uid={user.uid} /> : <Login />}</main>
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
      <button className="underline" onClick={() => sendPasswordResetEmail(auth, email).then(() => alert('Reset email sent')).catch(fail)}>Reset password</button>
    </div></>
}

function Home({ uid }: { uid: string }) {
  const [sessions, setSessions] = useState<Session[]>()
  const [days, setDays] = useState<Day[]>(DEFAULT)
  const [pending, setPending] = useState(false)
  const [tab, setTab] = useState<'Home' | 'Workout' | 'Anatomy' | 'Progress' | 'Settings'>('Home')
  const [body, setBody] = useState<Body>({ weights: [], step: 2.5 })
  const bodyRef = doc(db, 'users', uid, 'meta', 'body')
  const [lib, setLib] = useState<Lib>({})
  const [tour, setTour] = useState(() => { try { return !localStorage.getItem('toured') } catch { return true } })
  const libRef = doc(db, 'users', uid, 'meta', 'library')
  const putLib = (l: Lib) => { Object.entries(l).forEach(([n, x]) => { if (x.muscles) MAP[n] = x.muscles }); setLib(l) }
  const restore = async (file: File) => {
    try {
      const d = JSON.parse(await file.text())
      if (!Array.isArray(d.sessions)) throw new Error('This is not a Lift Log export')
      if (!confirm(`Import ${d.sessions.length} workouts? Matching records will be replaced.`)) return
      d.sessions.forEach((s: Session) => void setDoc(ref(s.id), s).catch(fail))
      if (d.days) void setDoc(routineRef, { days: d.days }).catch(fail)
      if (d.body) void setDoc(bodyRef, d.body).catch(fail)
      if (d.library) void setDoc(libRef, d.library).catch(fail)
    } catch (e) { fail(e as Error) }
  }
  const erase = async () => {
    const u = auth.currentUser!
    if (!navigator.onLine || Date.now() - Date.parse(u.metadata.lastSignInTime!) > 3e5) return alert('Connect to the internet, sign out, sign in again, then retry.')
    if (prompt('This deletes your account and all data. Type DELETE') !== 'DELETE') return
    try {
      await Promise.all([...sessions!.map(s => deleteDoc(ref(s.id))), ...['routine', 'body', 'library'].map(n => deleteDoc(doc(db, 'users', uid, 'meta', n)))])
      await deleteUser(u)
    } catch (e) { fail(e as Error) }
  }
  const ref = (id: string) => doc(db, 'users', uid, 'sessions', id)
  const routineRef = doc(db, 'users', uid, 'meta', 'routine')
  useEffect(() => {
    const a = onSnapshot(query(collection(db, 'users', uid, 'sessions'), orderBy('date', 'desc')), { includeMetadataChanges: true },
      s => { setSessions(s.docs.map(d => d.data() as Session)); setPending(s.metadata.hasPendingWrites) }, fail)
    const b = onSnapshot(routineRef, d => d.exists() && setDays(d.data().days), fail)
    const c = onSnapshot(bodyRef, d => d.exists() && setBody(d.data() as Body), fail)
    const l = onSnapshot(libRef, d => d.exists() && putLib(d.data() as Lib), fail)
    return () => { a(); b(); c(); l() }
  }, [uid])
  if (!sessions) return <p>Loading your workouts</p>
  // Not awaited: offline writes only resolve after the server confirms them
  const save = (s: Session) => void setDoc(ref(s.id), s).catch(fail)
  const active = sessions.find(s => s.status === 'active')
  const monday = new Date(); monday.setHours(0,0,0,0); monday.setDate(monday.getDate() - ((monday.getDay() + 1) % 7)) // week starts Saturday
  const done = sessions.filter(s => s.status === 'done')

  return <>
    <header className="flex justify-between items-baseline"><h1>{tab}</h1><span className="text-sm">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</span></header>
    {pending && <p className="text-sm">Waiting to sync</p>}
    <nav className="nav">{(['Home','Workout','Anatomy','Progress','Settings'] as const).map(t =>
      <button key={t} aria-current={tab === t} onClick={() => setTab(t)}>{t}</button>)}</nav>
    {tour && <Tour go={setTab} close={() => { setTour(false); try { localStorage.setItem('toured', '1') } catch {} }} />}
    {tab === 'Home' && <Dashboard done={done} days={days} body={body} week={+monday} go={() => setTab('Workout')} />}
    {tab === 'Anatomy' && <Anatomy done={done} />}
    {tab === 'Progress' && <Progress done={done} days={days} body={body} save={x => void setDoc(bodyRef, x).catch(fail)} />}
    {tab === 'Workout' && (active
      ? <Workout key={active.id} initial={active} history={done} step={body.step} save={save} discard={() => void deleteDoc(ref(active.id))} />
      : days.map(d => <section key={d.name} className="bg-white rounded-lg p-4 space-y-2">
          <h2>{d.name}</h2><p className="text-sm">{d.exercises.map(e => e.name).join(', ')}</p>
          <button className="btn main mr-2" onClick={() => save(newSession(d, done))}>Start</button>
          <button className="btn" onClick={() => save({ ...newSession(d, done), status: 'skipped' })}>Skip</button>
        </section>))}

    {tab === 'Workout' && !active && <Library lib={lib} save={l => { putLib(l); void setDoc(libRef, l).catch(fail) }} />}

    {tab === 'Progress' && (sessions.filter(s => s.status !== 'active').map(s =>
      <details key={s.id} className="bg-white rounded-lg p-3">
        <summary>{new Date(s.date).toLocaleDateString()}: {s.day} {s.status === 'skipped' && '(skipped)'}</summary>
        {s.status === 'done' && s.exercises.map((e, i) => <p key={i} className="text-sm mt-2"><b>{e.name}</b> {e.note}<br />
          {e.log.filter(l => l.done).map(l => `${l.kg ? l.kg + ' kg × ' : ''}${l.reps}`).join(', ') || 'No sets logged'}</p>)}
        {s.note && <p className="text-sm mt-2">{s.note}</p>}
      </details>))}

    {tab === 'Settings' && <>
      <label className="block">Smallest weight increase (kg)<input type="number" step="0.25" value={body.step} onChange={e => void setDoc(bodyRef, { ...body, step: +e.target.value }).catch(fail)} /></label>
      <button className="btn mr-2" onClick={() => download('lift-log.json', JSON.stringify({ sessions, days, body, library: lib }))}>Export JSON</button>
      <button className="btn mr-2" onClick={() => download('sets.csv', 'date,exercise,kg,reps,reps_left\n' + done.flatMap(x => x.exercises.flatMap(e => e.log.filter(l => l.done).map(l => [new Date(x.date).toISOString(), `"${e.name.replace(/"/g, '""')}"`, l.kg, l.reps, l.rir].join(',')))).join('\n'))}>Export CSV</button>
      <button className="btn" onClick={() => signOut(auth)}>Sign out</button>
      <button className="btn ml-2 text-[#C87570]" onClick={() => void erase()}>Delete account</button>
      <label className="block">Import a JSON backup<input type="file" accept=".json" onChange={e => e.target.files?.[0] && void restore(e.target.files[0])} /></label>
      <button className="btn" onClick={() => { setTour(true); setTab('Home') }}>Replay tour</button>
      <p className="text-sm">Signed in as {auth.currentUser?.email}. {pending ? 'Changes waiting to sync.' : 'No changes waiting to sync.'}</p>
      <h2>Routine</h2><Routine initial={days} save={d => { void setDoc(routineRef, { days: d }).catch(fail); setTab('Workout') }} />
    </>}
  </>
}

function Workout({ initial, history, step, save, discard }: { step: number; initial: Session; history: Session[]; save: (s: Session) => void; discard: () => void }) {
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
      <p className="text-sm">{MAP[e.name]?.split('|')[0].replaceAll(',', ', ')}</p>
      <p className="text-sm">{e.sets} × {e.target}. Last time: {previous(history, e.name).map(l => `${l.kg ? l.kg + ' kg × ' : ''}${l.reps}`).join(', ') || 'none'}</p>
      {suggest(history, e, step) && <p className="text-sm font-semibold">{suggest(history, e, step)!.text}
        {suggest(history, e, step)!.kg && <button className="btn ml-2" onClick={() => update({ ...s, exercises: s.exercises.map((x, a) => a === i ? { ...x, log: x.log.map(l => l.done ? l : { ...l, kg: suggest(history, e, step)!.kg! }) } : x) })}>Use it</button>}</p>}
      <input placeholder="Exercise note" value={e.note ?? ''} onChange={v => update({ ...s, exercises: s.exercises.map((x, a) => a === i ? { ...x, note: v.target.value } : x) })} />
      {e.log.map((l, j) => <div key={j} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
        <input inputMode="decimal" placeholder="kg" aria-label="Weight in kg" value={l.kg} onChange={v => setLog(i, j, { kg: v.target.value })} />
        <input inputMode="numeric" placeholder={e.target.includes('sec') ? 'sec' : 'reps'} aria-label="Reps or seconds" value={l.reps} onChange={v => setLog(i, j, { reps: v.target.value })} />
        <select aria-label="Reps left in reserve" value={l.rir} onChange={v => setLog(i, j, { rir: v.target.value })}>
          <option value="">Left?</option><option>0</option><option>1</option><option>2</option><option>3+</option></select>
        <button className={`btn ${l.done ? 'done' : ''}`} disabled={!l.done && !l.reps} onClick={() => { setLog(i, j, { done: !l.done }); if (!l.done) setRest(90) }}>{l.done ? '✓' : 'Log'}</button>
      </div>)}
      <button className="btn mr-2" onClick={() => update({ ...s, exercises: s.exercises.map((x, a) => a === i ? { ...x, log: [...x.log, { ...(x.log[x.log.length - 1] ?? { kg: '', reps: '' }), rir: '', done: false }] } : x) })}>Add set</button>
      <button className="btn" disabled={!e.log.length || e.log[e.log.length - 1].done} onClick={() => update({ ...s, exercises: s.exercises.map((x, a) => a === i ? { ...x, log: x.log.slice(0, -1) } : x) })}>Remove set</button>
    </section>)}
    <input placeholder="Session note" value={s.note} onChange={e => update({ ...s, note: e.target.value })} />
    <div className="flex gap-2 sticky bottom-16 md:bottom-2 card">
      <button className="btn main" onClick={() => save({ ...s, status: 'done' })}>Finish workout</button>
      <button className="btn" onClick={() => confirm('Delete this workout?') && discard()}>Discard</button>
    </div>
    {rest > 0 && <button className="btn done fixed bottom-36 right-4" onClick={() => setRest(0)}>Rest {rest}s. Tap to skip</button>}
  </>
}

function Routine({ initial, save }: { initial: Day[]; save: (d: Day[]) => void }) {
  const [days, setDays] = useState(initial)
  const edit = (i: number, f: (d: Day) => void) => { const n = structuredClone(days); f(n[i]); setDays(n) }
  return <>{days.map((d, i) => <section key={i} className="space-y-2">
    <input aria-label="Day name" value={d.name} onChange={v => edit(i, x => { x.name = v.target.value })} />
    <div className="flex gap-2"><select aria-label="Training day" value={d.weekday ?? ''} onChange={v => edit(i, x => { if (v.target.value) x.weekday = +v.target.value; else delete x.weekday })}>
      <option value="">No fixed weekday</option>{['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map((n, k) => <option key={n} value={k}>{n}</option>)}</select>
      <button className="btn" onClick={() => confirm('Remove this day?') && setDays(days.filter((_, k) => k !== i))}>Remove day</button></div>
    {d.exercises.map((e, j) => <div key={j} className="grid grid-cols-[3fr_1fr_2fr_auto_auto] gap-1">
      <input aria-label="Exercise" value={e.name} onChange={v => edit(i, x => { x.exercises[j].name = v.target.value })} />
      <input aria-label="Sets" type="number" min="1" max="10" value={e.sets} onChange={v => edit(i, x => { x.exercises[j].sets = Math.min(10, Math.max(1, +v.target.value)) })} />
      <input aria-label="Rep target" value={e.target} onChange={v => edit(i, x => { x.exercises[j].target = v.target.value })} />
      <button aria-label="Move up" disabled={!j} onClick={() => edit(i, x => { x.exercises.splice(j - 1, 0, ...x.exercises.splice(j, 1)) })}>↑</button>
      <button aria-label="Remove" onClick={() => edit(i, x => { x.exercises.splice(j, 1) })}>✕</button>
    </div>)}
    <button className="btn" onClick={() => edit(i, x => { x.exercises.push({ name: 'New exercise', sets: 2, target: '12' }) })}>Add exercise</button>
  </section>)}
  <button className="btn mr-2" onClick={() => setDays([...days, { name: `Day ${days.length + 1}`, exercises: [] }])}>Add day</button>
  <button className="btn main" onClick={() => save(days)}>Save routine</button></>
}

function download(name: string, text: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text])); a.download = name; a.click()
}
