export type Plan = { name: string; muscle: string; sets: number; reps: string }
export type Day = { title: string; exercises: Plan[] }
export type SetLog = { kg: string; reps: string; done: boolean }
export type Session = { id: string; day: string; startedAt: number; status: 'active' | 'done' | 'skipped'; note: string
  exercises: (Plan & { log: SetLog[] })[] }

const d = (title: string, rows: string): Day => ({ title, exercises: rows.split(';').map(r => {
  const [name, muscle, sets, reps] = r.split('|'); return { name, muscle, sets: +sets, reps } }) })

export const DEFAULT: Day[] = [
  d('Day 1: Chest, back and legs', 'Goblet squat|Quadriceps|3|12;Incline DB chest press|Chest|3|10–12;Single-arm DB row|Back|3|12 per arm;DB lateral raises|Shoulders|2|12–15;DB bicep curls|Biceps|2|12;Standing calf raises|Calves|2|15;Plank|Core|2|20–30 sec'),
  d('Day 2: Back, shoulders and posterior chain', 'DB Romanian deadlift|Hamstrings|2|12;Pull-ups|Back|3|3–4;Flat DB chest press|Chest|3|10–12;Seated DB shoulder press|Shoulders|2|10;Overhead DB triceps extension|Triceps|2|12;Reverse DB curls|Forearms|2|12;Reverse crunches|Core|2|12'),
  d('Day 3: Full body', 'Bodyweight split squats|Quadriceps|2|10 per leg;Barbell hip thrust|Glutes|3|12;Pull-ups|Back|2|3;DB lateral raises|Shoulders|2|12–15;YTW raises|Shoulders|2|8–10;DB bicep curls|Biceps|2|12;Overhead DB triceps extension|Triceps|2|12;Standing calf raises|Calves|2|15'),
]
