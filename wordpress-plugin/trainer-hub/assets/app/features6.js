TH.INCREMENTS = [0, 5, 10];
/* Batch 6: day-by-day program builder, program calendar, gym challenges with prizes, grouped menu. */
{
const TH = window.TH, { esc, today, addDays, fmtDate } = TH;
const DOW = d => new Date(d + 'T00:00:00').toLocaleDateString('en-AU', { weekday: 'short' });
const blankItem = () => ({ exercise_id: 0, sets: 3, reps: '8-10', weight_kg: null, rest_sec: 90 });

/* Workouts from programs a user owns or has on their calendar can be opened and logged. */
const extraBase = TH.extraWorkouts;
TH.extraWorkouts = (db, uid) => [...new Set([...(extraBase ? extraBase(db, uid) : []), ...(db.enrollments || []).filter(e => e.user === uid).flatMap(e => ((db.programs || []).find(p => p.id === e.program) || { workouts: [] }).workouts)])];

/* ---------- demo data ---------- */
TH.SEED_HOOKS.push((db, { wids }) => {
  const w = Object.values(wids || {}), R = { rest: true }, W = id => ({ workout: id });
  const p1 = db.programs.find(p => p.id === 1), p2 = db.programs.find(p => p.id === 2), p3 = db.programs.find(p => p.id === 3);
  Object.assign(p1, { title: '4-week strength starter', weeks: 4, increment_kg: 5, days: [W(w[0]), R, W(w[1]), R, W(w[2]), R, R] });
  Object.assign(p2, { title: 'Hybrid engine: 4 weeks', weeks: 4, days: [W(311), R, R, W(311), R, W(311), R] });
  Object.assign(p3, { weeks: 4, days: [W(w[1]), R, R, R, R, R, R] });
  for (const p of db.programs) p.workouts = [...new Set(p.days.filter(d => d.workout).map(d => d.workout))];
  db.enrollments = [{ id: 1, user: 7, program: 1, start: addDays(today(), -9), by: 7, created: addDays(today(), -9) }, { id: 2, user: 9, program: 2, start: addDays(today(), -3), by: 9, created: addDays(today(), -3) },
    { id: 3, user: 3, program: 1, start: addDays(today(), -2), by: 2, created: addDays(today(), -3) }];
  // A gym-run challenge with a prize, from the verified gym owner.
  const [s, e] = TH.periodRange('month');
  db.challenges.push({ id: 950, kind: 'gym', gym: 1, prize: 'Free month of membership and a Newstead Strength Co tee', creator: 14, title: 'Newstead December lift-a-thon', metric: 'volume', period: 'month', start: s, end: e, members: [3, 4, 7], invited: [], audience: 'everyone', created: addDays(today(), -5) });
});

/* ---------- demo backend ---------- */
const baseMock = TH.MockAPI;
TH.MockAPI = function () {
  const api = baseMock();
  const X = () => api._ctx(), R = fn => X().run(fn);
  const plan = p => { const { db, exName } = X(); return (p.days || []).map((d, i) => { const w = d.workout ? db.workouts.find(x => x.id === d.workout) : null;
    return w ? { day: i + 1, rest: false, workout_id: w.id, title: w.title, items: w.items.map(it => ({ ...it, name: exName(it.exercise_id) })) } : { day: i + 1, rest: true }; }); };
  const baseProgs = api.programs;
  api.programs = async () => { const list = await baseProgs(); const { db } = X(); return list.map(p => ({ ...p, plan: plan(db.programs.find(x => x.id === p.id)) })); };
  api.saveProgram = d => R(() => { const { db, me, need, fail, id } = X(); need('trainer'); if (!String(d.title || '').trim()) fail('Name the program.');
    const price = d.free ? 0 : Math.round(+d.price * 100) / 100; if (!(price === 0 || (price >= 5 && price <= 999))) fail('Price it between A$5 and A$999, or make it free.');
    const days = (d.days || []).slice(0, 84); if (!days.length) fail('Add at least one day.');
    if (!days.some(x => !x.rest)) fail('Add at least one training day.');
    const exIds = db.exercises.filter(e => e.status === 'approved' || e.author === me).map(e => e.id);
    days.forEach((x, i) => { if (x.rest) return; if (!String(x.title || '').trim()) fail(`Name the workout on day ${i + 1}.`); x.items = (x.items || []).filter(it => +it.exercise_id);
      if (!x.items.length) fail(`Add at least one exercise on day ${i + 1}, or make it a rest day.`); if (x.items.some(it => !exIds.includes(+it.exercise_id))) fail(`Pick exercises from the library on day ${i + 1}.`); });
    let p = d.id && db.programs.find(x => x.id === +d.id && x.trainer === me); if (!p) { p = { id: id(), trainer: me, created: today(), status: 'draft' }; db.programs.push(p); }
    const outDays = days.map((x, i) => { if (x.rest) return { rest: true };
      const items = x.items.map(it => ({ exercise_id: +it.exercise_id, sets: Math.max(1, Math.min(20, +it.sets || 3)), reps: String(it.reps || '').slice(0, 12) || '10', weight_kg: it.weight_kg === '' || it.weight_kg == null ? null : +it.weight_kg, rest_sec: Math.max(0, Math.min(600, +it.rest_sec || 0)), superset: '', notes: '' }));
      let w = x.workout_id && db.workouts.find(y => y.id === +x.workout_id && y.program === p.id);
      if (!w) { w = { id: id(), author: me, is_template: false, assigned: [], program: p.id, notes: '' }; db.workouts.push(w); }
      Object.assign(w, { title: String(x.title).slice(0, 60), items }); return { workout: w.id }; });
    Object.assign(p, { title: String(d.title).slice(0, 80), description: String(d.description || '').slice(0, 2000), price, weeks: Math.max(Math.ceil(outDays.length / 7), Math.min(12, Math.max(1, +d.weeks || 4))), days: outDays, increment_kg: TH.INCREMENTS.includes(+d.increment_kg) ? +d.increment_kg : 0, workouts: [...new Set(outDays.filter(x => x.workout).map(x => x.workout))], status: d.publish ? 'published' : p.status });
    return { id: p.id }; });

  const canSchedule = (p, uid) => { const { db, me, role, clientsOf } = X(); if (uid !== me) return role() === 'trainer' && p.trainer === me && clientsOf(me).includes(uid);
    return (db.purchases || []).some(x => x.program === p.id && x.user === me) || (db.enrollments || []).some(e => e.program === p.id && e.user === me); };
  const enrOut = e => { const { db, user, exName } = X(); const p = db.programs.find(x => x.id === e.program); const pl = plan(p), weeks = p.weeks || 4, n = weeks * 7, inc = +p.increment_kg || 0;
    const days = Array.from({ length: n }, (_, i) => { const date = addDays(e.start, i), slot = pl[i % pl.length];
      const done = !slot.rest && db.sessions.some(s => s.user === e.user && s.workout === slot.workout_id && s.date.slice(0, 10) === date);
      const wk = Math.floor(i / 7) + 1, add = inc * (wk - 1);
      return { date, day: i + 1, week: wk, add_kg: add, rest: slot.rest, workout: slot.rest ? null : { id: slot.workout_id, title: slot.title, items: slot.items.map(it => ({ name: it.name || exName(it.exercise_id), sets: it.sets, reps: it.reps, weight_kg: it.weight_kg ? it.weight_kg + add : it.weight_kg })) }, done }; });
    return { id: e.id, program_id: p.id, title: p.title, trainer_name: p.personal ? 'AI planner' : user(p.trainer).name, ai: !!p.personal, start: e.start, end: addDays(e.start, n - 1), weeks, increment_kg: inc, scheduled_by: e.by !== e.user ? user(e.by).name : null, days }; };
  Object.assign(api, {
    calendar: uid => R(() => { const { db, me, canView, fail } = X(); uid = +uid || me; if (!canView(uid)) fail('You cannot see this person.');
      return (db.enrollments || []).filter(e => e.user === uid && db.programs.some(p => p.id === e.program)).map(enrOut).sort((a, b) => (a.end < today()) - (b.end < today()) || (a.start < b.start ? -1 : 1)); }),
    schedule: (pid, start, uid) => R(() => { const { db, me, fail, id } = X(); uid = +uid || me; const p = (db.programs || []).find(x => x.id === +pid); if (!p) fail('Program not found.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(start || '')) fail('Pick a start date.'); if (start < addDays(today(), -27) || start > addDays(today(), 365)) fail('Pick a start date within the next year.');
      if (!canSchedule(p, uid)) fail(uid === me ? 'Buy the program first.' : 'You can only schedule your own programs for your clients.');
      db.enrollments = (db.enrollments || []).filter(e => !(e.user === uid && e.program === p.id)); db.enrollments.push({ id: id(), user: uid, program: p.id, start, by: me, created: today() }); return true; }),
    unschedule: eid => R(() => { const { db, me, fail, clientsOf } = X(); const e = (db.enrollments || []).find(x => x.id === +eid); if (!e || (e.user !== me && !clientsOf(me).includes(e.user))) fail('Not found.');
      db.enrollments = db.enrollments.filter(x => x.id !== e.id); return true; }),
    createGymChallenge: (gid, d) => R(() => { const { db, me, id, fail } = X(); const g = (db.gyms || []).find(x => x.id === +gid);
      if (!g || g.owner !== me || !g.plan || g.plan.status !== 'active') fail('Only the verified owner of this gym can post challenges.');
      if (!String(d.title || '').trim()) fail('Give the challenge a name.'); if (!TH.METRICS[d.metric] || d.metric === 'points') fail('Pick what to compete on.');
      let start, end; if (d.period === 'custom') { start = d.start; end = d.end; if (!start || !end || end < start) fail('Pick a start and end date.'); } else [start, end] = TH.periodRange(d.period || 'month');
      db.challenges.push({ id: id(), kind: 'gym', gym: g.id, prize: String(d.prize || '').trim().slice(0, 200), creator: me, title: String(d.title).slice(0, 80), metric: d.metric, period: d.period || 'month', start, end, members: [], invited: [], audience: 'everyone', created: today() }); return true; }),
  });
  // Gym challenges carry the gym's name; everyone can see and join them.
  const baseCh = api.challenges;
  api.challenges = async () => { const list = await baseCh(); const { db } = X(); return list.map(c => c.gym ? { ...c, gym_name: ((db.gyms || []).find(g => g.id === c.gym) || {}).name || 'A gym' } : c); };
  const baseGym = api.gym;
  api.gym = async gid => { const g = await baseGym(gid), all = await api.challenges(); return { ...g, challenges: all.filter(c => c.gym === +gid && c.status !== 'finished') }; };
  return api;
};

/* ---------- WordPress backend ---------- */
const baseRest = TH.RestAPI;
TH.RestAPI = function (cfg) {
  const api = baseRest(cfg);
  const call = async (method, path, body) => { const sep = cfg.root.includes('?') ? '&' : '?';
    const res = await fetch(cfg.root + path.replace('?', sep), { method, credentials: 'same-origin', headers: { 'X-WP-Nonce': cfg.nonce, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({})); if (!res.ok) throw new Error(data.message || 'Something went wrong.'); return data; };
  Object.assign(api, {
    calendar: uid => call('GET', '/calendar?user_id=' + (uid || 0)),
    schedule: (pid, start, uid) => call('POST', '/calendar', { program_id: pid, start, user_id: uid || 0 }),
    unschedule: eid => call('DELETE', '/calendar/' + eid),
    createGymChallenge: (gid, d) => call('POST', `/gyms/${gid}/challenges`, d),
  });
  return api;
};

/* ======================= UI ======================= */
const ui = () => TH.ui, A = () => TH.api;
Object.assign(TH.ui.ICON, { cal: TH.ui.ICON.cal || '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>', apple: '<path d="M12 7c-3-2-7 0-7 5s3 8 5 8c1 0 1.5-.5 2-.5s1 .5 2 .5c2 0 5-3 5-8s-4-7-7-5z"/><path d="M12 7c0-2 1-3 3-4"/>', people: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M15 20c0-2.5 1.5-4.5 4-4.5"/>', briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 12h18"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>' });
Object.assign(TH.NAV_MOD, { calendar: 'sell_programs' });

/* ---------- calendar ---------- */
/* One calendar for everything: every program a member is on is merged by date, with month, week and day views. */
/* Fixed colours by type: AI planner workouts green, trainer-set programs brand red, other program workouts blue, classes yellow. */
const AI_COLOR = '#15803d', PROG_COLOR = '#1d4ed8';
/* Programs a trainer scheduled for their client use the brand red (--hot) from the style. */
const TRAINER_COLOR = '#ff5a1f';
const calColor = e => e.ai || e.trainer_name === 'AI planner' || e.trainer_name === 'Routine planner' ? AI_COLOR : e.scheduled_by ? TRAINER_COLOR : PROG_COLOR;
const calState = TH.calState = TH.calState || { mode: 'month', date: null };
const dObj = d => new Date(d + 'T00:00:00'), iso = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const monday = d => addDays(d, -((dObj(d).getDay() + 6) % 7));
const CLASS_COLOR = '#facc15';
const calEvents = list => { const by = {}; list.forEach(e => { const color = calColor(e);
  e.days.forEach(d => { (by[d.date] = by[d.date] || []).push({ e, d, color }); }); }); return by; };
const classesBy = cls => { const by = {}; (cls || []).forEach(c => (by[c.starts.slice(0, 10)] = by[c.starts.slice(0, 10)] || []).push(c)); Object.values(by).forEach(a => a.sort((x, y) => x.starts < y.starts ? -1 : 1)); return by; };
const hm = c => { const [h, m] = c.starts.slice(11, 16).split(':').map(Number); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''}${h < 12 ? 'am' : 'pm'}`; };
const clsPill = c => c.status === 'waitlist' ? '<span class="pill warn">Waitlist</span>' : '<span class="pill hot">Booked</span>';
/* Classes a member has booked (or is waitlisted for). For a trainer looking at a client, the client's bookings in that trainer's classes. */
TH.calClasses = async uid => { const me = ui().st.me; uid = +uid; if (!me.modules.classes) return [];
  const all = await A().classes().catch(() => []);
  return all.filter(c => !c.cancelled).map(c => { const st = uid === me.id ? c.my_status : ((c.roster || []).find(r => r.id === uid && r.status !== 'cancelled') || {}).status;
    return st === 'booked' || st === 'waitlist' ? { ...c, status: st } : null; }).filter(Boolean); };
const exLine = it => `<li>${esc(it.name)} <span>${it.sets}×${esc(String(it.reps))}${it.weight_kg ? ' @ ' + it.weight_kg + ' kg' : ''}</span></li>`;
const startBtn = (d, big) => `<button class="btn p ${big ? '' : 's'}" data-start="${d.workout.id}" data-add="${d.add_kg || 0}">Start${big ? ' workout' : ''}</button>`;
function calendarHtml(list, opts = {}) {
  const t = today(), cls = opts.classes || []; if (!list.length && !cls.length) return opts.empty || '';
  const cby = classesBy(cls), by = calEvents(list), mode = calState.mode, cur = calState.date || t;
  const train = date => (by[date] || []).filter(x => !x.d.rest), kls = date => cby[date] || [], restOnly = date => (by[date] || []).length && !train(date).length && !kls(date).length;
  let title, body;
  if (mode === 'month') {
    const first = cur.slice(0, 8) + '01', last = iso(new Date(dObj(first).getFullYear(), dObj(first).getMonth() + 1, 0)), cells = [];
    for (let d = monday(first); d <= last || cells.length % 7; d = addDays(d, 1)) cells.push(d);
    title = dObj(first).toLocaleDateString('en-AU', { month: 'long', year: 'numeric' });
    body = `<div class="calm"><div class="calmh">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<div>${x}</div>`).join('')}</div><div class="calmg">${cells.map(d => { const ev = train(d);
      return `<button type="button" class="calmc${d.slice(0, 7) !== first.slice(0, 7) ? ' out' : ''}${d === t ? ' today' : ''}${restOnly(d) ? ' rest' : ''}" data-act="calday" data-date="${d}" aria-label="${fmtDate(d)}${ev.length || kls(d).length ? ': ' + [...ev.map(x => x.d.workout.title), ...kls(d).map(c => hm(c) + ' ' + c.title)].join(', ') : ''}"><span class="calmn">${+d.slice(8)}</span>${ev.map(x => `<span class="calchip${x.d.done ? ' done' : ''}" style="--c:${x.color}">${x.d.done ? '✓ ' : ''}${esc(x.d.workout.title)}</span>`).join('')}${kls(d).map(c => `<span class="calchip cls${c.status === 'waitlist' ? ' wait' : ''}" style="--c:${CLASS_COLOR}">${hm(c)} ${esc(c.title)}</span>`).join('')}${restOnly(d) ? '<span class="calrestm">Rest</span>' : ''}</button>`; }).join('')}</div></div>`;
  } else if (mode === 'week') {
    const m = monday(cur), days = Array.from({ length: 7 }, (_, i) => addDays(m, i));
    title = `${fmtDate(days[0]).replace(/ \d{4}$/, '')} – ${fmtDate(days[6])}`;
    body = `<div class="calgrid">${days.map(d => { const ev = train(d);
      const kc = kls(d); return `<div class="calday${d === t ? ' today' : ''}${!ev.length && !kc.length ? ' rest' : ''}${ev.length && ev.every(x => x.d.done) ? ' done' : ''}"><button type="button" class="caldate linkish" data-act="calday" data-date="${d}"><b>${DOW(d)}</b> ${fmtDate(d).replace(/ \d{4}$/, '')}</button>
      ${ev.length ? ev.map(x => `<div class="calev" style="--c:${x.color}"><div class="calw">${esc(x.d.workout.title)}${x.d.done ? ' <span class="pill ok">Done</span>' : ''}</div><div class="mut" style="font-size:11px">${esc(x.e.title)} · week ${x.d.week}</div><ul class="calex">${x.d.workout.items.map(exLine).join('')}</ul>${opts.start && d === t && !x.d.done ? startBtn(x.d) : ''}</div>`).join('') : ''}${kc.map(c => `<div class="calev" style="--c:${CLASS_COLOR}"><div class="calw">${esc(c.title)}</div><div class="mut" style="font-size:11px">${hm(c)} · ${c.duration} min${c.location ? ' · ' + esc(c.location) : ''}</div><div>${clsPill(c)}</div></div>`).join('')}${!ev.length && !kc.length ? `<div class="calrest">${restOnly(d) ? 'Rest day' : 'Nothing planned'}</div>` : ''}</div>`; }).join('')}</div>`;
  } else {
    const ev = by[cur] || [], tr = ev.filter(x => !x.d.rest), kc = kls(cur);
    title = dObj(cur).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    body = tr.map(x => `<div class="calev big" style="--c:${x.color}"><div class="ch"><div><h3 style="margin:0">${esc(x.d.workout.title)}</h3><p class="mut sm" style="margin:2px 0 0">${esc(x.e.title)} · week ${x.d.week}, day ${x.d.day}${x.d.add_kg ? ` · +${x.d.add_kg} kg on week 1` : ''}</p></div>${x.d.done ? '<span class="pill ok">Done</span>' : opts.start && cur === t ? startBtn(x.d, true) : ''}</div>
      <table class="stack"><thead><tr><th>Exercise</th><th class="n">Sets</th><th class="n">Reps</th><th class="n">kg</th></tr></thead><tbody>${x.d.workout.items.map(it => `<tr><td>${esc(it.name)}</td><td class="n">${it.sets}</td><td class="n">${esc(String(it.reps))}</td><td class="n">${it.weight_kg || '—'}</td></tr>`).join('')}</tbody></table></div>`).join('')
      + kc.map(c => `<div class="calev big" style="--c:${CLASS_COLOR}"><div class="ch"><div><h3 style="margin:0">${esc(c.title)} <span class="mut sm" style="font-family:Inter;font-weight:500">class</span></h3><p class="mut sm" style="margin:2px 0 0">${hm(c)} · ${c.duration} min${c.location ? ' · ' + esc(c.location) : ''} · with ${esc(c.trainer_name)}</p></div><div class="row">${clsPill(c)}${opts.start && !c.past ? `<button class="btn s ghost" data-act="unbook" data-id="${c.id}">${c.status === 'waitlist' ? 'Leave waitlist' : 'Cancel booking'}</button>` : ''}</div></div>${c.notes ? `<p class="sm" style="margin:0">${esc(c.notes)}</p>` : ''}</div>`).join('')
      + (tr.length || kc.length ? '' : `<div class="empty" style="margin:0">${ev.length ? `Rest day (${ev.map(x => esc(x.e.title)).join(', ')}). Walk, stretch, sleep well.` : 'Nothing planned on this day.'}</div>`);
  }
  const seg = `<div class="seg" role="group" aria-label="Calendar view">${[['month', 'Month'], ['week', 'Week'], ['day', 'Day']].map(([k, l]) => `<button type="button" class="${mode === k ? 'on' : ''}" data-act="calmode" data-v="${k}">${l}</button>`).join('')}</div>`;
  const legend = `<div class="callist">${cls.length ? `<div class="calprog"><span class="caldot" style="--c:${CLASS_COLOR}"></span><div style="flex:1"><b>Classes</b><br><span class="mut sm">${cls.filter(c => !c.past).length} upcoming booking${cls.filter(c => !c.past).length === 1 ? '' : 's'}</span></div>${opts.start ? '<button class="btn s ghost" data-go="classes">Book classes</button>' : ''}</div>` : ''}${list.map(e => `<div class="calprog"><span class="caldot" style="--c:${calColor(e)}"></span><div style="flex:1"><b>${esc(e.title)}</b><br><span class="mut sm">${fmtDate(e.start)} – ${fmtDate(e.end)} · by ${esc(e.trainer_name)}${e.scheduled_by ? ` · scheduled by ${esc(e.scheduled_by)}` : ''}${e.increment_kg ? ` · +${e.increment_kg} kg a week` : ''}${e.end < t ? ' · finished' : ''}</span></div>${opts.remove ? `<button class="btn s ghost" data-act="unsched" data-id="${e.id}">Remove</button>` : ''}</div>`).join('')}</div>`;
  return `<div class="card calcard"><div class="ch calbar"><div class="row"><button type="button" class="btn s" data-act="calnav" data-v="0">Today</button><button type="button" class="btn s ghost" data-act="calnav" data-v="-1" aria-label="Previous">‹</button><button type="button" class="btn s ghost" data-act="calnav" data-v="1" aria-label="Next">›</button><h3 class="caltitle" style="margin:0 0 0 6px">${esc(title)}</h3></div>${seg}</div>${body}</div>
  <div class="card"><h3>On this calendar</h3>${legend}</div>`;
}
TH.ACTIONS.calmode = d => { calState.mode = d.v; return ui().render(); };
TH.ACTIONS.calday = d => { calState.mode = 'day'; calState.date = d.date; return ui().render(); };
TH.ACTIONS.calnav = d => { const cur = calState.date || today(), v = +d.v;
  if (!v) calState.date = today();
  else if (calState.mode === 'month') { const x = dObj(cur); calState.date = iso(new Date(x.getFullYear(), x.getMonth() + v, 1)); }
  else calState.date = addDays(cur, v * (calState.mode === 'week' ? 7 : 1));
  return ui().render(); };
TH.VIEWS.calendar = async () => { const me = ui().st.me, [list, classes] = await Promise.all([A().calendar(me.id), TH.calClasses(me.id)]);
  return `<div class="head"><div><h1>Calendar</h1><p>Your programs and booked classes in one calendar. Tap a day to see everything on it.</p></div><button class="btn" data-go="store">Programs</button></div>
  ${calendarHtml(list, { classes, remove: true, start: true, empty: `<div class="empty">No program on your calendar yet. ${me.trainers.length ? 'Your trainer can schedule one for you, or ' : ''}open <a href="#" data-go="store">Programs</a>, pick one you own and choose a start date.</div>` })}`; };
TH.ACTIONS.unsched = async d => { if (!(await ui().dialog('Remove from calendar?', 'Your logged workouts stay in your history.', 'Remove', true))) return; await A().unschedule(+d.id); ui().toast('Removed from calendar'); return ui().render(); };

/* Today: lead with what the calendar says for today. */
const todayBase6 = TH.VIEWS.today;
TH.VIEWS.today = async () => { let html = await todayBase6(); const me = ui().st.me; if (!me.modules.sell_programs) return html;
  const list = await A().calendar(me.id).catch(() => []), t = today(), hits = list.map(e => ({ e, d: e.days.find(x => x.date === t) })).filter(x => x.d);
  if (!hits.length) return html;
  const card = hits.map(({ e, d }) => d.rest ? `<div class="card"><div class="ch"><h3>Rest day</h3><span class="mut sm">${esc(e.title)} · week ${d.week}</span></div><p class="mut" style="margin:0">Nothing scheduled today. Walk, stretch, sleep well.${(() => { const nx = e.days.find(x => x.date > t && !x.rest); return nx ? ` Next up: <b>${esc(nx.workout.title)}</b> on ${DOW(nx.date)}.` : ''; })()}</p></div>`
    : `<div class="hero-w"><div><p style="margin:0 0 4px">Today · ${esc(e.title)} · week ${d.week}</p><h2>${esc(d.workout.title)}</h2><p>${d.workout.items.map(i => esc(i.name)).slice(0, 4).join(', ')}${d.workout.items.length > 4 ? '…' : ''}</p></div>${d.done ? '<span class="pill ok">Done today</span>' : `<button class="btn p" data-start="${d.workout.id}" data-add="${d.add_kg || 0}">Start workout</button>`}</div>`).join('');
  html = html.replace(/<div class="hero-w">[\s\S]*?Start workout<\/button><\/div>/, '');
  const i = html.indexOf('</div></div>') + 12; return html.slice(0, i) + card + html.slice(i); };

/* Store: owned programs get an "Add to calendar" date picker; details show the weekly plan. */
const weekPlan = p => `<div class="calgrid plan">${(p.plan || []).map(d => `<div class="calday${d.rest ? ' rest' : ''}"><div class="caldate"><b>Day ${d.day}</b></div>${d.rest ? '<div class="calrest">Rest</div>' : `<div class="calw">${esc(d.title)}</div><ul class="calex">${d.items.map(it => `<li>${esc(it.name)} <span>${it.sets}×${esc(String(it.reps))}</span></li>`).join('')}</ul>`}</div>`).join('')}</div>`;
const storeBase6 = TH.VIEWS.store;
TH.VIEWS.store = async () => { let html = await storeBase6(); const list = await A().programs();
  for (const p of list.filter(x => x.owned)) html = html.replace(`<div class="row"><span class="pill ok">Owned</span><button class="btn s" data-go="today">Train it now</button></div>`, m => `<form class="row" data-form="sched" data-id="${p.id}" style="flex-wrap:wrap"><span class="pill ok">Owned</span><input type="date" name="start" value="${today()}" style="width:auto" aria-label="Start date"><button class="btn p s">Add to calendar</button></form>`);
  return html; };
TH.FORMS.sched = async (fd, f) => { await A().schedule(+f.dataset.id, fd.start, +(f.dataset.user || 0)); ui().toast(`On the calendar from ${fmtDate(fd.start)}`); return f.dataset.user ? ui().render() : ui().go('calendar'); };
const programBase6 = TH.VIEWS.program;
TH.VIEWS.program = async () => { const html = await programBase6(), p = (await A().programs()).find(x => x.id === ui().st.p.id); return p ? html + `<div class="card"><h3>The plan</h3><p class="mut sm">${p.plan.length} days${p.plan.length < p.weeks * 7 ? ', repeating' : ''} over ${p.weeks} weeks from the day you choose.${p.increment_kg ? ` Weights go up ${p.increment_kg} kg each week (week ${p.weeks} is +${p.increment_kg * (p.weeks - 1)} kg).` : ''}</p>${weekPlan(p)}</div>` : html; };

/* Trainer: schedule a program on a client's calendar from their page. */
const clientBase6 = TH.VIEWS.client;
TH.VIEWS.client = async () => { const html = await clientBase6(), st = ui().st; if (!st.me.modules.sell_programs) return html;
  const [progs, cal, classes] = await Promise.all([A().programs(), A().calendar(st.p.id).catch(() => []), TH.calClasses(st.p.id)]);
  return html + `<div class="card"><div class="ch"><h3>Program calendar</h3></div>${progs.length ? `<form class="row" data-form="sched" data-id="0" data-user="${st.p.id}" style="flex-wrap:wrap;margin-bottom:10px"><select name="program" style="width:auto" onchange="this.form.dataset.id=this.value">${progs.map(p => `<option value="${p.id}">${esc(p.title)}${p.status !== 'published' ? ' (draft)' : ''}</option>`).join('')}</select><input type="date" name="start" value="${addDays(today(), 1)}" style="width:auto"><button class="btn p s">Schedule</button></form>` : '<p class="mut sm">Build a program under Programs to schedule it here.</p>'}</div>`
    + calendarHtml(cal, { classes, remove: true });
};
const schedForm = TH.FORMS.sched;
TH.FORMS.sched = async (fd, f) => { if (fd.program) f.dataset.id = fd.program; return schedForm(fd, f); };

/* ---------- program builder: 7-day plan with exercises per day ---------- */
TH.ACTIONS.newprog = () => { ui().st.pedit = { id: 0, title: '', description: '', price: 39, free: false, weeks: 4, increment_kg: 0, days: [0, 1, 2, 3, 4, 5, 6].map(i => i % 2 ? { rest: true } : { rest: false, title: '', items: [blankItem()] }) }; return ui().go('pedit'); };
TH.ACTIONS.editprog = async d => { const p = (await A().programs()).find(x => x.id === +d.id);
  ui().st.pedit = { id: p.id, title: p.title, description: p.description, price: +p.price || 39, free: !+p.price, weeks: p.weeks, increment_kg: +p.increment_kg || 0, days: p.plan.length ? p.plan.map(x => x.rest ? { rest: true } : { rest: false, workout_id: x.workout_id, title: x.title, items: x.items.map(it => ({ exercise_id: it.exercise_id, sets: it.sets, reps: it.reps, weight_kg: it.weight_kg, rest_sec: it.rest_sec })) }) : Array.from({ length: 7 }, () => ({ rest: true })) };
  return ui().go('pedit'); };
const syncPedit = () => { const s = ui().st.pedit, f = document.querySelector('[data-form=prog]'); if (!s || !f) return s;
  for (const k of ['title', 'description', 'price', 'weeks']) if (f.elements[k]) s[k] = f.elements[k].value; if (f.elements.free) s.free = f.elements.free.checked;
  s.days.forEach((d, i) => { if (d.rest) return; const t = f.querySelector(`[name="d${i}title"]`); if (t) d.title = t.value;
    d.items.forEach((it, j) => { for (const k of ['exercise_id', 'sets', 'reps', 'weight_kg', 'rest_sec']) { const el = f.querySelector(`[name="d${i}e${j}${k}"]`); if (el) it[k] = el.value; } }); });
  return s; };
TH.VIEWS.pedit = async () => { const p = ui().st.pedit; if (!p) return ui().go('tprograms');
  const exs = await A().exercises(), ws = await A().workouts(), opt = sel => `<option value="0">Pick an exercise</option>${exs.map(e => `<option value="${e.id}" ${+sel === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}`;
  return `<button class="btn s ghost" data-go="tprograms">← Programs</button><div class="head" style="margin-top:8px"><h1>${p.id ? 'Edit program' : 'New program'}</h1></div>
  <form data-form="prog"><div class="card"><label class="f">Name<input name="title" value="${esc(p.title)}" required maxlength="80"></label><label class="f">Description<textarea name="description" rows="3">${esc(p.description)}</textarea></label><div class="g2"><div><label class="f">Price (A$)<input name="price" type="number" min="5" max="999" step="1" value="${esc(String(p.price))}" ${p.free ? 'disabled' : ''}></label><label class="chk" style="margin-top:6px"><input type="checkbox" name="free" ${p.free ? 'checked' : ''}> Free program (members add it at no cost, no checkout)</label></div><label class="f">Length (weeks)<input name="weeks" type="number" min="1" max="12" value="${esc(String(p.weeks))}"></label></div>
  <div class="ch" style="margin:6px 0 0;flex-wrap:wrap;gap:8px"><div><b>Automatic weekly weight increase</b><p class="mut sm" style="margin:2px 0 0">Set the starting kg for week 1 below. ${+p.increment_kg ? `Every exercise with a starting kg goes up ${p.increment_kg} kg each week: week 2 is +${p.increment_kg} kg, week ${p.weeks} is +${p.increment_kg * Math.max(0, (+p.weeks || 1) - 1)} kg.` : 'Turn this on to add weight each week as the program repeats.'}</p></div><div class="seg" role="group" aria-label="Weekly weight increase">${TH.INCREMENTS.map(v => `<button type="button" class="${+p.increment_kg === v ? 'on' : ''}" data-act="pinc" data-v="${v}">${v ? '+' + v + ' kg' : 'Off'}</button>`).join('')}</div></div></div>
  <h2 style="margin:18px 0 6px">Plan</h2><p class="mut sm" style="margin:0 0 10px">Day 1 is the start date the member picks. Add as many days as you need, up to 12 weeks. If the plan is shorter than the program, it repeats from day 1 (a 7-day plan repeats every week). Training days you leave empty are saved as rest days.</p>
  ${p.days.map((d, i) => `<div class="card pday"><div class="ch"><h3>Day ${i + 1} <span class="mut sm" style="font-family:Inter;font-weight:500">week ${Math.floor(i / 7) + 1}</span></h3><div class="row">${seg2(i, d.rest)}<button type="button" class="btn s ghost" data-act="pdaycopy" data-d="${i}">Copy day</button>${p.days.length > 1 ? `<button type="button" class="btn s ghost" data-act="pdaydel" data-d="${i}" aria-label="Remove day ${i + 1}">Remove</button>` : ''}</div></div>
    ${d.rest ? '<p class="mut sm" style="margin:0">Rest day.</p>' : `<div class="row" style="gap:8px;flex-wrap:wrap"><label class="f" style="flex:1;min-width:200px">Workout name<input name="d${i}title" value="${esc(d.title || '')}" placeholder="e.g. Upper body A" maxlength="60"></label>${ws.length ? `<label class="f" style="min-width:200px">Copy exercises from<select data-copyday="${i}"><option value="">Pick a workout…</option>${ws.filter(w => w.items.length).map(w => `<option value="${w.id}">${esc(w.title)}</option>`).join('')}</select></label>` : ''}</div>
    <div class="scroll"><table class="stack pex"><thead><tr><th>Exercise</th><th class="n">Sets</th><th class="n">Reps</th><th class="n">${+p.increment_kg ? 'Week 1 kg' : 'kg'}</th><th class="n">Rest (s)</th><th></th></tr></thead><tbody>${d.items.map((it, j) => `<tr><td><select name="d${i}e${j}exercise_id" aria-label="Exercise">${opt(it.exercise_id)}</select></td><td class="n"><input name="d${i}e${j}sets" type="number" min="1" max="20" value="${esc(String(it.sets))}" aria-label="Sets"></td><td class="n"><input name="d${i}e${j}reps" value="${esc(String(it.reps))}" maxlength="12" aria-label="Reps"></td><td class="n"><input name="d${i}e${j}weight_kg" type="number" step="0.5" min="0" value="${it.weight_kg == null ? '' : esc(String(it.weight_kg))}" placeholder="—" aria-label="Weight"></td><td class="n"><input name="d${i}e${j}rest_sec" type="number" min="0" max="600" step="15" value="${esc(String(it.rest_sec))}" aria-label="Rest"></td><td class="n"><div class="row end"><button type="button" class="btn s ghost" data-act="pexup" data-d="${i}" data-j="${j}" aria-label="Move up" ${j ? '' : 'disabled'}>↑</button><button type="button" class="btn s ghost" data-act="pexdel" data-d="${i}" data-j="${j}" aria-label="Delete exercise">✕</button></div></td></tr>`).join('')}</tbody></table></div>
    <button type="button" class="btn s" data-act="pexadd" data-d="${i}" style="margin-top:8px">+ Add exercise</button>`}</div>`).join('')}
  <div class="row" style="margin-bottom:14px;flex-wrap:wrap"><button type="button" class="btn" data-act="pdayadd">+ Add a day</button><button type="button" class="btn" data-act="pweekadd">+ Copy the last 7 days as a new week</button><span class="mut sm">${p.days.length} day${p.days.length === 1 ? '' : 's'} · ${Math.ceil(p.days.length / 7)} week${p.days.length > 7 ? 's' : ''}</span></div>
  <div class="row end"><button class="btn" name="go" value="draft">Save draft</button><button class="btn p" name="go" value="publish">Save and publish</button></div></form>`; };
const seg2 = (i, rest) => `<div class="seg"><button type="button" class="${!rest ? 'on' : ''}" data-act="pdaytype" data-d="${i}" data-v="train">Training</button><button type="button" class="${rest ? 'on' : ''}" data-act="pdaytype" data-d="${i}" data-v="rest">Rest</button></div>`;
TH.ACTIONS.pdaytype = d => { const s = syncPedit(), day = s.days[+d.d]; if (d.v === 'rest') s.days[+d.d] = { rest: true, _was: day.rest ? day._was : day }; else if (day.rest) s.days[+d.d] = day._was || { rest: false, title: '', items: [blankItem()] }; return ui().render(); };
const cloneDay = d => d.rest ? { rest: true } : { rest: false, title: d.title, items: d.items.map(it => ({ ...it })) };
document.addEventListener('change', e => { const t = e.target; if (t.name !== 'free' || !t.form || t.form.dataset.form !== 'prog') return; const pr = t.form.elements.price; if (pr) pr.disabled = t.checked; const s = ui().st.pedit; if (s) s.free = t.checked; });
TH.ACTIONS.pinc = d => { syncPedit().increment_kg = +d.v; return ui().render(); };
TH.ACTIONS.pdayadd = () => { const s = syncPedit(); if (s.days.length >= 84) return ui().toast('A plan can have up to 84 days (12 weeks).'); s.days.push({ rest: false, title: '', items: [blankItem()] }); return ui().render(); };
TH.ACTIONS.pweekadd = () => { const s = syncPedit(); if (s.days.length + 7 > 84) return ui().toast('A plan can have up to 84 days (12 weeks).'); s.days.push(...s.days.slice(-7).map(cloneDay)); s.weeks = Math.max(+s.weeks || 0, Math.ceil(s.days.length / 7)); return ui().render(); };
TH.ACTIONS.pdaycopy = d => { const s = syncPedit(); if (s.days.length >= 84) return ui().toast('A plan can have up to 84 days (12 weeks).'); s.days.splice(+d.d + 1, 0, cloneDay(s.days[+d.d])); return ui().render(); };
TH.ACTIONS.pdaydel = d => { const s = syncPedit(); if (s.days.length > 1) s.days.splice(+d.d, 1); return ui().render(); };
TH.ACTIONS.pexadd = d => { syncPedit().days[+d.d].items.push(blankItem()); return ui().render(); };
TH.ACTIONS.pexdel = d => { const it = syncPedit().days[+d.d].items; it.splice(+d.j, 1); if (!it.length) it.push(blankItem()); return ui().render(); };
TH.ACTIONS.pexup = d => { const it = syncPedit().days[+d.d].items, j = +d.j; [it[j - 1], it[j]] = [it[j], it[j - 1]]; return ui().render(); };
document.addEventListener('change', async e => { const t = e.target; if (!t.dataset || t.dataset.copyday == null || !t.value) return; const s = syncPedit(), w = (await A().workouts()).find(x => x.id === +t.value); if (!w) return;
  const day = s.days[+t.dataset.copyday]; day.items = w.items.map(it => ({ exercise_id: it.exercise_id, sets: it.sets, reps: it.reps, weight_kg: it.weight_kg, rest_sec: it.rest_sec })); if (!day.title) day.title = w.title; ui().render(); });
TH.FORMS.prog = async () => { const pub = document.activeElement && document.activeElement.value === 'publish', s = syncPedit();
  await A().saveProgram({ id: s.id, title: s.title, description: s.description, price: s.price, free: !!s.free, weeks: s.weeks, increment_kg: +s.increment_kg || 0, publish: pub, days: s.days.map(d => d.rest || (!String(d.title || '').trim() && !d.items.some(it => +it.exercise_id)) ? { rest: true } : { rest: false, workout_id: d.workout_id || 0, title: d.title, items: d.items.filter(it => +it.exercise_id).map(it => ({ exercise_id: +it.exercise_id, sets: +it.sets, reps: it.reps, weight_kg: it.weight_kg === '' ? null : it.weight_kg, rest_sec: +it.rest_sec })) }) });
  ui().st.pedit = null; ui().toast(pub ? (s.free ? 'Saved and published free' : 'Saved and on sale') : 'Draft saved'); return ui().go('tprograms'); };

/* ---------- gym challenges with prizes ---------- */
const gymBase6 = TH.VIEWS.gym;
TH.VIEWS.gym = async () => { const html = await gymBase6(), g = await A().gym(ui().st.p.id), me = ui().st.me; if (!me.modules.challenges) return html;
  const list = (g.challenges || []).map(c => `<li><span><a href="#" data-go="challenge" data-id="${c.id}"><b>${esc(c.title)}</b></a><br><span class="mut sm">${esc(TH.METRICS[c.metric][0])} · ends ${fmtDate(c.end)} · ${c.board.length} in</span>${c.prize ? `<br><span class="sm">🏆 ${esc(c.prize)}</span>` : ''}</span>${c.joined ? '<span class="pill ok">In</span>' : ['client', 'solo'].includes(me.role) ? `<button class="btn p s" data-act="chjoin" data-id="${c.id}">Join</button>` : ''}</li>`).join('');
  const form = g.mine && g.verified ? `<details class="card"><summary><b>Post a challenge</b></summary><form data-form="gymch" data-id="${g.id}" style="margin-top:10px"><label class="f">Name<input name="title" required maxlength="80" placeholder="e.g. Summer squat-off"></label><div class="g2"><label class="f">Compete on<select name="metric">${Object.entries(TH.METRICS).filter(([k]) => k !== 'points').map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></label><label class="f">How long<select name="period"><option value="week">This week</option><option value="month" selected>This month</option><option value="custom">Custom dates</option></select></label></div><div class="g2"><label class="f">Start<input type="date" name="start" value="${today()}"></label><label class="f">End<input type="date" name="end" value="${addDays(today(), 28)}"></label></div><label class="f">Prize (optional)<input name="prize" maxlength="200" placeholder="e.g. A free month of membership"></label><p class="mut sm">Open to everyone on Trainer Hub, members of any gym. You hand out the prize.</p><button class="btn p">Post challenge</button></form></details>` : '';
  const block = list || form ? `<div class="card"><h3>Challenges at ${esc(g.name)}</h3>${list ? `<ul class="list">${list}</ul>` : '<p class="mut">No challenges running.</p>'}</div>${form}` : '';
  const at = html.lastIndexOf('</div></div>'); return html.slice(0, at) + block + html.slice(at); };
TH.FORMS.gymch = async (fd, f) => { await A().createGymChallenge(+f.dataset.id, fd); ui().toast('Challenge posted'); return ui().render(); };
// Show gym name and prize on challenge cards.
const chBase6 = TH.VIEWS.challenges;
TH.VIEWS.challenges = async () => { let html = await chBase6(); const list = await A().challenges();
  for (const c of list.filter(x => x.kind === 'gym')) html = html.replace(new RegExp(`(data-go="challenge" data-id="${c.id}">[\\s\\S]*?<p class="mut sm" style="margin:0 0 10px">[^<]*?)Platform challenge</p>`), `$1Gym challenge by ${esc(c.gym_name)}</p>${c.prize ? `<p class="sm" style="margin:-4px 0 10px">🏆 Prize: ${esc(c.prize)}</p>` : ''}`);
  return html; };
const oneBase6 = TH.VIEWS.challenge;
TH.VIEWS.challenge = async () => { const html = await oneBase6(), c = (await A().challenges()).find(x => x.id === ui().st.p.id); if (!c || !c.prize) return html;
  const i = html.indexOf('</div>', html.indexOf('<div class="head"')); return html.slice(0, i) + `<p class="sm" style="margin:6px 0 0">🏆 Prize from ${esc(c.gym_name || 'the organiser')}: <b>${esc(c.prize)}</b></p>` + html.slice(i); };

/* ---------- menu: a few categories, each with tabs ---------- */
const MENU = {
  client: [['g_train', 'Train', 'play', ['today', 'calendar', 'planner', 'store', 'classes']], ['g_progress', 'Progress', 'chart', ['progress', 'weight', 'rewards']], ['g_food', 'Nutrition', 'apple', ['food', 'meals', 'recipes', 'habits']], ['coach'], ['g_social', 'Community', 'people', ['feed', 'challenges', 'buddies', 'gyms']], ['profile']],
  solo: [['g_train', 'Train', 'play', ['today', 'calendar', 'planner', 'workouts', 'store', 'classes']], ['g_progress', 'Progress', 'chart', ['progress', 'weight', 'rewards']], ['g_food', 'Nutrition', 'apple', ['food', 'meals', 'recipes', 'habits']], ['g_social', 'Community', 'people', ['feed', 'challenges', 'buddies', 'gyms', 'market']], ['profile']],
  trainer: [['clients'], ['inbox'], ['g_build', 'Training', 'dumbbell', ['workouts', 'tprograms', 'library', 'trecipes']], ['g_biz', 'Business', 'briefcase', ['tclasses', 'tmarket', 'tbilling']], ['g_social', 'Community', 'people', ['feed', 'tchallenges', 'gyms']], ['profile']],
  admin: [['g_overview', 'Overview', 'home', ['overview', 'apptodo']], ['moderation'], ['g_people', 'People', 'users', ['users', 'adirectory']], ['g_content', 'Content', 'book', ['library', 'achallenges']], ['g_settings', 'Settings', 'gear', ['modules', 'billing']]],
};
const tabLabels = { overview: 'Overview', apptodo: 'App to-do', today: 'Today', calendar: 'Calendar', planner: 'AI planner', store: 'Programs', classes: 'Classes', tclasses: 'Classes', workouts: 'Workouts', progress: 'Charts', weight: 'Weight', rewards: 'Rewards', food: 'Food log', meals: 'Meal plan', recipes: 'Recipes', trecipes: 'Recipes', habits: 'Habits', feed: 'Feed', challenges: 'Challenges', tchallenges: 'Challenges', achallenges: 'Challenges', buddies: 'Buddies', gyms: 'Gyms', market: 'Find a trainer', tprograms: 'Programs', library: 'Exercises', tmarket: 'Marketplace', tbilling: 'Billing', users: 'People', adirectory: 'Gym directory', modules: 'Modules', billing: 'Billing' };
const allowed = (me, v) => { const m = TH.NAV_MOD[v]; return !m || (Array.isArray(m) ? m.some(x => me.modules[x]) : me.modules[m]); };
const afterHead = html => { const s = html.indexOf('<div class="head"'); if (s < 0) return 0; const re = /<\/?div\b/g; re.lastIndex = s; let depth = 0, m;
  while ((m = re.exec(html))) { depth += m[0] === '<div' ? 1 : -1; if (!depth) return html.indexOf('>', m.index) + 1; } return 0; };
// The routine planner (features7.js) loads later; this placeholder lets it sit in the Train group.
TH.VIEWS.planner = TH.VIEWS.planner || (async () => TH.plannerView ? TH.plannerView() : '');
// The admin's app to-do list (features8.js) loads later too.
TH.VIEWS.apptodo = TH.VIEWS.apptodo || (async () => TH.appTodoView ? TH.appTodoView() : '');
Object.assign(TH.NAV_MOD, { planner: ['planner', '_locked_planner'] });
const wrapped = new Set();
for (const [role, groups] of Object.entries(MENU)) {
  const old = TH.NAV[role] || [], byKey = Object.fromEntries(old.map(n => [n[0], n])), nav = [];
  for (const [k, label, icon, kids] of groups) {
    if (!kids) { if (byKey[k]) nav.push(byKey[k]); continue; }
    const have = kids.filter(v => TH.VIEWS[v]);
    nav.push([k, label, icon]);
    const mods = have.map(v => TH.NAV_MOD[v]); TH.NAV_MOD[k] = mods.some(m => !m) ? undefined : mods.flat(); if (!TH.NAV_MOD[k]) delete TH.NAV_MOD[k];
    TH.VIEWS[k] = async () => { const st = ui().st, on = have.filter(v => allowed(st.me, v)); const pick = on.includes(st.tab[k]) ? st.tab[k] : on[0]; st.view = pick; return TH.VIEWS[pick](); };
    for (const v of have) {
      TH.SUBVIEWS[v] = k;
      if (wrapped.has(v)) continue; wrapped.add(v);
      const base = TH.VIEWS[v];
      const prev = TH.VIEWS[v];
      TH.VIEWS[v] = async () => { const st = ui().st, grp = (MENU[st.me.role] || []).find(g => g[3] && g[3].includes(v)); const html = await prev(); if (!grp) return html;
        TH.SUBVIEWS[v] = grp[0]; const on = grp[3].filter(x => TH.VIEWS[x] && allowed(st.me, x)); if (on.length < 2) return html; st.tab[grp[0]] = v;
        const bar = `<div class="tabs">${on.map(x => `<button class="tab${x === v ? ' on' : ''}" data-go="${x}">${tabLabels[x] || x}</button>`).join('')}</div>`, i = afterHead(html);
        return i ? html.slice(0, i) + bar + html.slice(i) : bar + html; };
      void base;
    }
  }
  TH.NAV[role] = nav;
}
// Pages opened from inside a group (a program, a gym, a recipe…) light up that group.
for (const [s, parent] of Object.entries(TH.SUBVIEWS)) if (parent && TH.SUBVIEWS[parent] && TH.SUBVIEWS[parent] !== parent) TH.SUBVIEWS[s] = TH.SUBVIEWS[parent];
}
