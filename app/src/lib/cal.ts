import { CAL } from './theme';
import type { CalDay, Enrollment, Klass } from './types';

/** Calendar colour by type, the same rules as the website. */
export const enrColor = (e: Enrollment) => (e.ai || e.trainer_name === 'AI planner' ? CAL.ai : e.scheduled_by ? CAL.trainer : CAL.program);
export const enrLabel = (e: Enrollment) => (e.ai || e.trainer_name === 'AI planner' ? 'AI planner' : e.scheduled_by ? `Set by ${e.scheduled_by}` : 'Your program');

export type DayEvent = { e: Enrollment; d: CalDay; color: string };
export function byDate(list: Enrollment[]) {
  const out: Record<string, DayEvent[]> = {};
  for (const e of list) for (const d of e.days) if (!d.rest && d.workout) (out[d.date] ||= []).push({ e, d, color: enrColor(e) });
  return out;
}
export const classDate = (c: Klass) => c.starts.slice(0, 10);
export const classTime = (c: Klass) => c.starts.slice(11, 16);
