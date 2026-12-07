/** Local-date helpers. Dates are 'YYYY-MM-DD' strings in the phone's own time zone. */
const pad = (n: number) => String(n).padStart(2, '0');

export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => ymd(new Date());
export const parse = (s: string) => new Date(`${s}T00:00:00`);
export const addDays = (s: string, n: number) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
/** Monday = 1 … Sunday = 7 */
export const dow = (s: string) => ((parse(s).getDay() + 6) % 7) + 1;
export const monday = (s: string) => addDays(s, 1 - dow(s));
export const nowStamp = () => {
  const d = new Date();
  return `${ymd(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const fmtDay = (s: string) => parse(s).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });
export const fmtLong = (s: string) => parse(s).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' });
export const fmtMonth = (s: string) => parse(s).toLocaleDateString('en-AU', { month: 'long', year: 'numeric' });
export const fmtTime = (hm: string) => {
  const [h, m] = hm.split(':').map(Number);
  return `${h % 12 || 12}${m ? ':' + pad(m) : ''}${h < 12 ? 'am' : 'pm'}`;
};
