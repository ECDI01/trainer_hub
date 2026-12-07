/* Shapes returned by the engine (the same JSON the WordPress REST API returns). */
export type CalItem = { name: string; sets: number; reps: string; weight_kg: number | null };
export type CalDay = { date: string; day: number; week: number; add_kg: number; rest: boolean; done: boolean; workout: { id: number; title: string; items: CalItem[] } | null };
export type Enrollment = { id: number; program_id: number; title: string; trainer_name: string; ai: boolean; start: string; end: string; weeks: number; increment_kg: number; scheduled_by: string | null; days: CalDay[] };
export type Klass = { id: number; title: string; starts: string; duration: number; capacity: number; location: string; notes: string; trainer: number; trainer_name: string; booked: number; spots_left: number; waitlist: number; my_status: 'booked' | 'waitlist' | null; my_place: number | null; past: boolean; open?: boolean };
export type WorkoutItem = { exercise_id: number; exercise_name: string; sets: number; reps: string; weight_kg: number | null; rest_sec: number; superset?: string; notes?: string };
export type Workout = { id: number; title: string; notes?: string; items: WorkoutItem[]; trainer_id?: number; assigned_to?: number[]; is_template?: boolean };
export type Program = { id: number; title: string; description: string; price: number; weeks: number; trainer: number; trainer_name: string; status: string; owned: boolean; mine: boolean; workout_titles: string[]; increment_kg?: number; plan: { rest?: boolean; title?: string }[] };
export type Exercise = { id: number; name: string; muscle: string; equipment: string; status: string; category?: string; video?: string };
