export type Exercise = { name: string; sets: number; target: string; note?: string }
export type Day = { name: string; exercises: Exercise[]; weekday?: number }
export type SetLog = { kg: string; reps: string; rir: string; done: boolean }
export type Session = { id: string; day: string; date: number; status: 'active' | 'done' | 'skipped'; note: string
  exercises: (Exercise & { log: SetLog[] })[] }

const x = (name: string, sets: number, target: string): Exercise => ({ name, sets, target })
export const DEFAULT: Day[] = [
  { name: 'Day 1: Chest, back and legs', exercises: [x('Goblet squat',3,'12'), x('Incline DB chest press',3,'10–12'), x('Single-arm DB row',3,'12 per arm'), x('DB lateral raises',2,'12–15'), x('DB bicep curls',2,'12'), x('Standing calf raises',2,'15'), x('Plank',2,'20–30 sec')] },
  { name: 'Day 2: Back, shoulders and posterior chain', exercises: [x('DB Romanian deadlift',3,'12'), x('Pull-ups',3,'3–4'), x('Flat DB chest press',3,'10–12'), x('Seated DB shoulder press',2,'10'), x('Overhead DB triceps extension',2,'12'), x('Reverse DB curls',2,'12'), x('Reverse crunches',2,'12')] },
  { name: 'Day 3: Full body', exercises: [x('Bodyweight split squats',2,'10 per leg'), x('Barbell hip thrust',3,'12'), x('Pull-ups',2,'3'), x('DB lateral raises',2,'12–15'), x('YTW raises',2,'8–10'), x('DB bicep curls',2,'12'), x('Overhead DB triceps extension',2,'12'), x('Standing calf raises',2,'15')] },
]

/** Most recent completed sets for an exercise, across all days */
export function previous(history: Session[], name: string): SetLog[] {
  for (const s of history) {
    if (s.status !== 'done') continue
    const sets = s.exercises.filter(e => e.name === name).flatMap(e => e.log).filter(l => l.done)
    if (sets.length) return sets
  }
  return []
}

export function newSession(day: Day, history: Session[]): Session {
  return { id: crypto.randomUUID(), day: day.name, date: Date.now(), status: 'active', note: '',
    exercises: day.exercises.map(e => {
      const p = previous(history, e.name)
      return { ...e, log: Array.from({ length: e.sets }, (_, i) => {
        const l = p[i] ?? p[p.length - 1]
        return { kg: l?.kg ?? '', reps: l?.reps ?? '', rir: '', done: false }
      }) }
    }) }
}
