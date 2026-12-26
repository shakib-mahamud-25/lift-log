import { useState } from 'react'
import { MAP } from './stats'

export type Info = { equip: string; type: string; how: string; suggest?: string; easier: string; harder: string; muscles?: string }
export type Lib = Record<string, Info>
const i = (equip: string, type: string, how: string, easier: string, harder: string): Info => ({ equip, type, how, easier, harder })
const BASE: Lib = {
  'Goblet squat': i('Dumbbell','Squat','Hold one dumbbell at the chest, sit between your heels, stand up.','Bodyweight squat','Barbell front squat'),
  'Incline DB chest press': i('Dumbbells, incline bench','Push','Lower to the upper chest, press up without bouncing.','Incline push-up','Slower lowering'),
  'Single-arm DB row': i('Dumbbell, bench','Pull','Flat back, pull the elbow towards the hip.','Lighter weight with a pause','Barbell row'),
  'DB lateral raises': i('Dumbbells','Isolation','Raise to shoulder height with soft elbows.','One arm at a time','Pause at the top'),
  'DB bicep curls': i('Dumbbells','Isolation','Elbows by your sides, no swinging.','Alternate arms','Incline curl'),
  'Standing calf raises': i('Dumbbells or bodyweight','Isolation','Rise high, pause, lower fully.','Hold a wall','One leg'),
  'Plank': i('Floor','Core','Straight line from head to heels.','Knees down','Lift one foot'),
  'DB Romanian deadlift': i('Dumbbells','Hinge','Push hips back with a flat back until hamstrings stretch.','Bodyweight hinge','Barbell Romanian deadlift'),
  'Pull-ups': i('Pull-up bar','Pull','Start from a hang, pull chin over the bar.','Slow negatives','Add weight'),
  'Flat DB chest press': i('Dumbbells, flat bench','Push','Lower to chest level, press up.','Push-up','Barbell bench press'),
  'Seated DB shoulder press': i('Dumbbells, bench','Push','Press overhead without arching your back.','One arm at a time','Standing press'),
  'Overhead DB triceps extension': i('Dumbbell','Isolation','Elbows pointing up, lower behind the head.','Bench dips','Slower lowering'),
  'Reverse DB curls': i('Dumbbells','Isolation','Curl with palms facing down.','Lighter weight','Barbell reverse curl'),
  'Reverse crunches': i('Floor or bench','Core','Curl hips off the floor towards the chest.','Bent-knee raises','Hanging knee raises'),
  'Bodyweight split squats': i('Bodyweight','Lunge','Drop the back knee straight down.','Hold a wall','Hold dumbbells'),
  'Barbell hip thrust': i('Barbell, bench','Hinge','Upper back on bench, drive hips up, squeeze glutes.','Glute bridge','Pause at the top'),
  'YTW raises': i('Light dumbbells, incline bench','Isolation','Chest on bench, raise arms in Y, T and W shapes.','No weight','Longer pauses'),
}
const MUSCLES = ['Chest','Back','Shoulders','Biceps','Triceps','Forearms','Quads','Hamstrings','Glutes','Calves','Core']

export function Library({ lib, save }: { lib: Lib; save: (l: Lib) => void }) {
  const all: Lib = { ...BASE, ...lib }
  const [name, setName] = useState(''), [f, setF] = useState<Info>(i('','','','',''))
  const open = (n: string) => { setName(n); setF({ ...(all[n] ?? i('','','','','')), muscles: all[n]?.muscles ?? MAP[n] ?? '|' }) }
  const [p = '', q = ''] = (f.muscles ?? '|').split('|')
  const toggle = (side: 0 | 1, m: string) => {
    const lists = [p, q].map(x => x.split(',').filter(y => y && y !== m))
    if (!(side ? q : p).split(',').includes(m)) lists[side].push(m)
    setF({ ...f, muscles: lists.map(x => x.join(',')).join('|') })
  }
  return <section className="card space-y-2"><h2>Exercise library</h2>
    <input list="ex" placeholder="Pick an exercise or type a new name" value={name} onChange={e => open(e.target.value)} />
    <datalist id="ex">{Object.keys(all).map(n => <option key={n} value={n} />)}</datalist>
    {name && <>
      {([['equip','Equipment'],['type','Movement type'],['how','Instructions'],['suggest','Suggested sets × reps'],['easier','Easier option'],['harder','Harder option']] as const).map(([k, label]) =>
        <label key={k} className="block text-sm">{label}<input value={f[k] ?? ''} onChange={e => setF({ ...f, [k]: e.target.value })} /></label>)}
      {(['Primary','Secondary'] as const).map((label, side) => <div key={label}><p className="text-sm">{label} muscles</p>{MUSCLES.map(m =>
        <button key={m} className={`btn text-sm mr-1 mb-1 ${(side ? q : p).split(',').includes(m) ? 'main' : ''}`} onClick={() => toggle(side as 0 | 1, m)}>{m}</button>)}</div>)}
      <button className="btn main" onClick={() => { save({ ...lib, [name]: f }); setName('') }}>Save exercise</button>
    </>}
  </section>
}

const STEPS = [
  ['Home', 'Home shows your weight, this week’s workouts and what’s next.'],
  ['Workout', 'Press Start. Enter kg and reps, choose how many reps you had left, then press Log. A rest timer starts. Press Finish workout at the end. The exercise library is below the day list.'],
  ['Anatomy', 'Tap a muscle to see its sets, exercises and history. Amber means under 4 sets this week.'],
  ['Progress', 'Save your body weight here, ideally at the same time of day. Your charts, records, calendar and history are here too.'],
  ['Settings', 'Edit your routine, set your smallest weight jump, and export or import your data. You can replay this tour here.'],
] as const

export function Tour({ go, close }: { go: (t: typeof STEPS[number][0]) => void; close: () => void }) {
  const [n, setN] = useState(0)
  const move = (k: number) => { setN(k); go(STEPS[k][0]) }
  return <div role="dialog" aria-label="App tour" className="card fixed left-4 right-4 bottom-20 md:left-auto md:w-96 md:bottom-6 z-20 space-y-3 shadow-lg">
    <h2>{STEPS[n][0]} ({n + 1} of {STEPS.length})</h2><p>{STEPS[n][1]}</p>
    <div className="flex gap-2">
      {n > 0 && <button className="btn" onClick={() => move(n - 1)}>Back</button>}
      <button className="btn main" onClick={() => n < STEPS.length - 1 ? move(n + 1) : close()}>{n < STEPS.length - 1 ? 'Next' : 'Done'}</button>
      <button className="underline ml-auto" onClick={close}>Skip tour</button>
    </div>
  </div>
}
