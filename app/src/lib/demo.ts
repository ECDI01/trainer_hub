/**
 * Demo mode: the same people and data as the website's clickable preview, kept on the phone.
 * Nothing here talks to a server, so the app runs with no website, domain or host.
 * Later the app swaps this for the plugin's REST API (trainer-hub/v1) behind the same functions.
 */
import { CAL } from './theme';
import { addDays, dow, monday, nowStamp, today } from './dates';

export type Item = { exercise: string; muscle: string; sets: number; reps: string; kg: number | null; note?: string };
export type Workout = { title: string; items: Item[] };
export type Source = 'trainer' | 'program' | 'ai';
export type Entry = { key: string; date: string; source: Source; label: string; by: string; week: number; workout: Workout; done: boolean };
export type Klass = { id: number; title: string; date: string; time: string; minutes: number; capacity: number; booked: number; location: string; notes: string; coach: string; open: boolean; trainer: number };
export type LoggedSet = { exercise: string; kg: number; reps: number };
export type Session = { key: string; date: string; title: string; sets: LoggedSet[]; volume: number };
export type DemoUser = { id: number; name: string; role: 'client' | 'solo'; trainer: { id: number; name: string } | null; level: number; points: number; streakWeeks: number };
export type UserData = { bookings: Record<number, 'booked' | 'waitlist'>; sessions: Session[]; done: Record<string, true> };
export type Db = { v: number; userId: number; data: Record<number, UserData> };

export const DB_VERSION = 1;
export const USERS: DemoUser[] = [
  { id: 3, name: 'Mia Nguyen', role: 'client', trainer: { id: 2, name: 'Sam Taylor' }, level: 6, points: 3330, streakWeeks: 11 },
  { id: 7, name: 'Alex Morgan', role: 'solo', trainer: null, level: 6, points: 3455, streakWeeks: 12 },
];

const I = (exercise: string, muscle: string, sets: number, reps: string, kg: number | null, note?: string): Item => ({ exercise, muscle, sets, reps, kg, note });

/* ---------- programs ---------- */
type Program = { title: string; by: string; source: Source; weeks: number; increment: number; days: Record<number, Workout> };
const strengthStarter: Program = {
  title: '4-week strength starter', by: 'Sam Taylor', source: 'trainer', weeks: 4, increment: 2.5,
  days: {
    1: { title: 'Lower body A', items: [I('Barbell Back Squat', 'Quads', 4, '6', 60), I('Romanian Deadlift', 'Hamstrings', 3, '8', 70), I('Walking Lunge', 'Glutes', 3, '10 each', 12, 'Dumbbells, per hand'), I('Standing Calf Raise', 'Calves', 3, '12', 40)] },
    3: { title: 'Full body conditioning', items: [I('Kettlebell Swing', 'Glutes', 4, '15', 16), I('Push-up', 'Chest', 3, '12', null), I('Goblet Squat', 'Quads', 3, '12', 20), I('Plank', 'Core', 3, '40 s', null)] },
    6: { title: 'Upper body A', items: [I('Barbell Bench Press', 'Chest', 4, '6', 45), I('Barbell Row', 'Back', 4, '8', 45), I('Dumbbell Shoulder Press', 'Shoulders', 3, '10', 12, 'Per hand'), I('Lat Pulldown', 'Back', 3, '10', 40)] },
  },
};
const homeDumbbell: Program = {
  title: 'Home dumbbell 3-day', by: 'Kai Robinson', source: 'program', weeks: 6, increment: 0,
  days: {
    2: { title: 'Push', items: [I('Dumbbell Bench Press', 'Chest', 4, '10', 20, 'Per hand'), I('Dumbbell Shoulder Press', 'Shoulders', 3, '10', 14, 'Per hand'), I('Overhead Triceps Extension', 'Triceps', 3, '12', 12)] },
    4: { title: 'Pull', items: [I('Single-arm Dumbbell Row', 'Back', 4, '10 each', 24), I('Dumbbell Romanian Deadlift', 'Hamstrings', 3, '10', 22, 'Per hand'), I('Dumbbell Curl', 'Biceps', 3, '12', 10, 'Per hand')] },
    7: { title: 'Legs and core', items: [I('Goblet Squat', 'Quads', 4, '12', 24), I('Step-up', 'Quads', 3, '10 each', 10, 'Per hand'), I('Dead Bug', 'Core', 3, '10 each', null)] },
  },
};
/** AI planner workouts: a small rotation in demo mode. The full planner rules come across from the website later. */
const AI_ROTATION: Workout[] = [
  { title: 'Chest, Shoulders and Triceps', items: [I('Incline Dumbbell Press', 'Chest', 3, '8-12', 22, 'Per hand'), I('Cable Fly', 'Chest', 3, '12', 12), I('Lateral Raise', 'Shoulders', 3, '12-15', 8, 'Per hand'), I('Triceps Pushdown', 'Triceps', 3, '12', 25)] },
  { title: 'Back, Biceps and Core', items: [I('Seated Cable Row', 'Back', 3, '8-12', 50), I('Lat Pulldown', 'Back', 3, '10', 45), I('Hammer Curl', 'Biceps', 3, '12', 12, 'Per hand'), I('Hanging Knee Raise', 'Core', 3, '12', null)] },
  { title: 'Quads, Hamstrings and Glutes', items: [I('Leg Press', 'Quads', 3, '10-12', 120), I('Lying Leg Curl', 'Hamstrings', 3, '12', 35), I('Hip Thrust', 'Glutes', 3, '10', 60), I('Seated Calf Raise', 'Calves', 3, '15', 30)] },
];

type Plan = { program: Program; start: string } | { ai: true; days: number[]; start: string };
/** Which plans each demo member has on their calendar. AI roster days are 0-13 across a repeating 2-week roster. */
const plansFor = (uid: number): Plan[] => {
  const wk = monday(today());
  if (uid === 3) return [{ program: strengthStarter, start: addDays(wk, -7) }, { ai: true, days: [3, 10], start: wk }];
  return [{ program: homeDumbbell, start: addDays(wk, -14) }, { ai: true, days: [0, 4, 7, 11], start: wk }];
};

/** Every workout on the member's calendar between two dates. */
export function entries(uid: number, data: UserData, from: string, to: string): Entry[] {
  const out: Entry[] = [];
  for (const plan of plansFor(uid)) {
    let aiCount = 0;
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const since = Math.round((new Date(`${d}T00:00:00`).getTime() - new Date(`${plan.start}T00:00:00`).getTime()) / 864e5);
      if (since < 0) continue;
      if ('program' in plan) {
        const p = plan.program, week = Math.floor(since / 7) + 1;
        if (week > p.weeks) continue;
        const w = p.days[dow(d)];
        if (!w) continue;
        const add = p.increment * (week - 1);
        const workout = { title: w.title, items: w.items.map(it => ({ ...it, kg: it.kg != null ? it.kg + add : null })) };
        const key = `${p.source}:${d}`;
        out.push({ key, date: d, source: p.source, label: p.title, by: p.by, week, workout, done: !!data.done[key] });
      } else {
        if (!plan.days.includes(since % 14)) continue;
        aiCount = Math.floor(since / 14) * plan.days.length + plan.days.indexOf(since % 14);
        const key = `ai:${d}`;
        out.push({ key, date: d, source: 'ai', label: 'My AI plan', by: 'AI planner', week: Math.floor(since / 7) + 1, workout: AI_ROTATION[aiCount % AI_ROTATION.length], done: !!data.done[key] });
      }
    }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.source.localeCompare(b.source)));
}
export const entryColor = (e: Entry) => CAL[e.source];

/* ---------- classes ---------- */
type ClassDef = Omit<Klass, 'id' | 'date' | 'booked'> & { dow: number; base: number };
const CLASS_DEFS: ClassDef[] = [
  { dow: 1, base: 6, title: 'HIIT express', time: '06:00', minutes: 30, capacity: 16, location: "Sam's studio, Newstead", notes: 'Fast 30-minute interval session before work.', coach: 'Sam Taylor', open: true, trainer: 2 },
  { dow: 2, base: 3, title: 'Small-group strength', time: '18:00', minutes: 60, capacity: 3, location: "Sam's studio, Newstead", notes: 'Barbell work in a group of 3. Book early.', coach: 'Sam Taylor', open: false, trainer: 2 },
  { dow: 3, base: 2, title: 'Lunchtime core', time: '12:15', minutes: 30, capacity: 8, location: "Sam's studio, Newstead", notes: "Core and posture. For Sam's clients.", coach: 'Sam Taylor', open: false, trainer: 2 },
  { dow: 4, base: 5, title: 'Mobility and stretch', time: '17:30', minutes: 45, capacity: 14, location: 'New Farm Park, by the river', notes: 'Bring a mat. Gentle and good for sore legs.', coach: 'Sam Taylor', open: true, trainer: 2 },
  { dow: 5, base: 4, title: 'Boxing fitness', time: '06:00', minutes: 45, capacity: 5, location: "Sam's studio, Newstead", notes: 'Gloves provided. Small group, books out fast.', coach: 'Sam Taylor', open: true, trainer: 2 },
  { dow: 6, base: 7, title: 'Saturday bootcamp', time: '07:00', minutes: 45, capacity: 12, location: 'New Farm Park, by the playground', notes: 'Bring a towel and water. Runs rain or shine.', coach: 'Sam Taylor', open: false, trainer: 2 },
  { dow: 6, base: 1, title: 'Beach HIIT', time: '08:00', minutes: 45, capacity: 20, location: 'Burleigh Heads, surf club', notes: 'Sand sprints and bodyweight circuits.', coach: 'Kai Robinson', open: true, trainer: 8 },
  { dow: 7, base: 9, title: 'Beach run club', time: '06:00', minutes: 50, capacity: 20, location: 'Burleigh Heads, surf club', notes: 'All paces welcome.', coach: 'Kai Robinson', open: true, trainer: 8 },
];
/** Classes for the next 4 weeks that this member can see: open classes, plus their own trainer's. */
export function classes(user: DemoUser, data: UserData): (Klass & { mine: 'booked' | 'waitlist' | null; spots: number })[] {
  const t = today(), wk = monday(t), now = nowStamp(), out = [];
  for (let w = 0; w < 4; w++) {
    for (const [i, c] of CLASS_DEFS.entries()) {
      if (!c.open && user.trainer?.id !== c.trainer) continue;
      const date = addDays(wk, 7 * w + c.dow - 1);
      if (`${date} ${c.time}` < now) continue;
      const id = 1000 + w * 100 + i, mine = data.bookings[id] || null;
      const booked = Math.min(c.capacity, c.base) + (mine === 'booked' ? 1 : 0);
      const { dow: _d, base: _b, ...rest } = c;
      out.push({ ...rest, id, date, booked, mine, spots: Math.max(0, c.capacity - booked) });
    }
  }
  return out.sort((a, b) => (`${a.date} ${a.time}` < `${b.date} ${b.time}` ? -1 : 1));
}

/* ---------- storage shape ---------- */
const emptyUser = (): UserData => ({ bookings: {}, sessions: [], done: {} });
export function seed(): Db {
  const data: Record<number, UserData> = {};
  for (const u of USERS) data[u.id] = emptyUser();
  // A booking each, so the calendar shows a class straight away.
  data[3].bookings[1005] = 'booked'; // Saturday bootcamp this week
  data[7].bookings[1003] = 'booked'; // Mobility and stretch this week
  // Earlier workouts count as done, so progress isn't empty.
  for (const u of USERS) for (const e of entries(u.id, data[u.id], addDays(today(), -42), addDays(today(), -1))) {
    data[u.id].done[e.key] = true;
    const sets = e.workout.items.flatMap(it => Array.from({ length: it.sets }, () => ({ exercise: it.exercise, kg: it.kg ?? 0, reps: parseInt(it.reps, 10) || 10 })));
    data[u.id].sessions.push({ key: e.key, date: e.date, title: e.workout.title, sets, volume: sets.reduce((a, s) => a + s.kg * s.reps, 0) });
  }
  return { v: DB_VERSION, userId: 3, data };
}
export const userData = (db: Db, uid: number) => db.data[uid] || emptyUser();
