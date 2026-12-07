/* Trainer Hub front-end app: shared logic + data layer.
   In WordPress (window.TH_CONFIG present) it talks to the plugin's REST API.
   Anywhere else it runs on an in-browser demo backend with sample data. */
{
const TH = window.TH = window.TH || {};

/* ---------- utils ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const parseDay = s => { const [y,m,d] = String(s).slice(0,10).split('-').map(Number); return new Date(y, m-1, d); };
const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate()+n); return ymd(d); };
const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);
const fmtDate = (s, opt = {day:'numeric', month:'short'}) => s ? parseDay(s).toLocaleDateString('en-AU', opt) : '';
const ago = s => { if (!s) return 'Never'; const n = daysBetween(String(s).slice(0,10), today()); return n <= 0 ? 'Today' : n === 1 ? 'Yesterday' : n < 7 ? `${n} days ago` : n < 14 ? 'Last week' : `${Math.floor(n/7)} weeks ago`; };
const money = n => 'A$' + Number(n || 0).toFixed(2);
const round = (n, d = 1) => Math.round(n * 10**d) / 10**d;
Object.assign(TH, { esc, ymd, today, parseDay, addDays, daysBetween, fmtDate, ago, money, round });

/* ---------- module registry (mirrors the plugin) ---------- */
TH.MODULES = [
 ['accounts','Core','Accounts and roles','Admin, trainer, client and solo accounts; trainer–client links.',[],'core',1],
 ['workouts','Core','Workout builder','Programs, sets, supersets, templates, assign to clients.',[],'core',1],
 ['exercises','Core','Exercise library','Video library plus trainer uploads (approved by admin).',[],'core',1],
 ['progress','Core','Progress tracking','A chart for every exercise per user; PBs and workout history.',[],'core',1],
 ['weight_loss','Progress','Weight-loss tracking','Weigh-ins, smoothed trend, goal weight and weekly rate.',[],'on',1],
 ['chat','Coaching','Chat','1-to-1 text messages between trainers and their clients; messages can be reported.',[],'on',1],
 ['checkins','Coaching','Check-ins','Weekly check-in forms with a trainer inbox and replies.',[],'on',1],
 ['habits','Coaching','Habits','Daily habits with ticks, streaks and points.',[],'on',1],
 ['form_checks','Coaching','Form-check videos','Client uploads a video of a set; trainer replies with a verdict and notes pinned to moments in the video.',['chat'],'on',1],
 ['food_logging','Nutrition','Food logging','Macros and kJ per meal against a daily target.',[],'on',1],
 ['au_food_db','Nutrition','AU food database','Australian Food Composition Database.',['food_logging'],'on',0],
 ['barcode','Nutrition','Barcode scanning','Scan packaged foods (Open Food Facts); new products need admin approval.',['food_logging'],'on',1],
 ['recipes','Nutrition','Recipes','Users build recipes; macros and kJ calculated.',['food_logging'],'on',1],
 ['recipe_library','Nutrition','Shared recipe library','Publish recipes; ratings, saves, moderation.',['recipes'],'on',1],
 ['meal_planner','Nutrition','Meal planner','Weekly plans from recipes and foods.',['recipes'],'on',1],
 ['shopping_list','Nutrition','Shopping list','Built from the meal plan, grouped by aisle.',['meal_planner'],'on',1],
 ['points','Engagement','Points and levels','Points for workouts, habits, logging, posts.',[],'on',1],
 ['streaks','Engagement','Streaks and badges','Streak counters, milestone badges.',['points'],'on',1],
 ['challenges','Engagement','Challenges','Trainer- or admin-run challenges.',[],'on',1],
 ['leaderboards','Engagement','Leaderboards','Rankings for challenges and points.',['any','challenges','points'],'on',1],
 ['buddy_challenges','Engagement','Buddy challenges','Challenge buddies weekly, monthly or yearly.',['gym_buddies'],'on',1],
 ['gym_buddies','Community','Gym buddies','Profiles, buddy requests, block and report.',[],'on',1],
 ['social_feed','Community','Social feed','Posts, likes, comments, shared workouts; reporting tools.',[],'off',1],
 ['payments','Business','Payments','Stripe billing for trainers.',[],'on',1],
 ['sell_programs','Business','Sell programs','Trainers sell ready-made programs; buyers get the workouts straight away.',['payments'],'on',1],
 ['marketplace','Business','Trainer marketplace','Public trainer directory; members send coaching requests.',['payments'],'off',1],
 ['classes','Business','Group classes and bookings','Timetable, capacity, waitlists.',[],'on',1],
 ['wearables','Platform','Wearable sync','Steps, sleep and resting heart rate from Apple Health, Health Connect, Garmin, Fitbit.',[],'on',1],
 ['offline','Platform','Offline mode','Log workouts, food, weigh-ins and habits with no signal; they sync when back online.',[],'on',1],
].map(([key, area, name, desc, needs, def, built]) => {
  const any = needs[0] === 'any';
  return { key, area, name, desc, needs: any ? needs.slice(1) : needs, any, core: def === 'core', def: def !== 'off', built: !!built };
});
TH.modByKey = Object.fromEntries(TH.MODULES.map(m => [m.key, m]));
TH.PREMIUM_DEFAULT = ['planner']; // modules solo users pay for unless the admin changes it
TH.moduleOn = (key, sw) => {
  const m = TH.modByKey[key]; if (!m) return false;
  if (m.core) return true;
  if (!sw[key]) return false;
  if (!m.needs.length) return true;
  const ok = m.needs.map(n => TH.moduleOn(n, sw));
  return m.any ? ok.includes(true) : !ok.includes(false);
};

/* ---------- calculations (mirror the plugin's PHP) ---------- */
TH.e1rm = (kg, reps) => reps <= 0 || kg <= 0 ? 0 : reps === 1 ? kg : round(kg * (1 + reps / 30), 1);
TH.rangeStart = r => ({ '1m': addDays(today(), -30), '3m': addDays(today(), -91), '6m': addDays(today(), -182), '1y': addDays(today(), -365) }[r] || '1970-01-01');

TH.seriesFromSets = (sets, range) => {
  const start = TH.rangeStart(range), days = {};
  for (const s of sets) {
    const d = s.date.slice(0, 10); if (d < start) continue;
    const p = days[d] || (days[d] = { date: d, top_weight: 0, e1rm: 0, volume: 0, reps: 0, sets: 0 });
    p.top_weight = Math.max(p.top_weight, s.kg); p.e1rm = Math.max(p.e1rm, TH.e1rm(s.kg, s.reps));
    p.volume += s.kg * s.reps; p.reps += s.reps; p.sets++;
  }
  return Object.values(days).sort((a, b) => a.date < b.date ? -1 : 1).map(p => ({ ...p, volume: round(p.volume, 1) }));
};
TH.bestFromSets = sets => {
  const b = { top_weight: 0, top_weight_date: null, e1rm: 0, e1rm_date: null, most_reps: 0 };
  for (const s of sets) {
    const e = TH.e1rm(s.kg, s.reps);
    if (s.kg > b.top_weight) { b.top_weight = s.kg; b.top_weight_date = s.date.slice(0, 10); }
    if (e > b.e1rm) { b.e1rm = e; b.e1rm_date = s.date.slice(0, 10); }
    b.most_reps = Math.max(b.most_reps, s.reps);
  }
  return b;
};
TH.weightSummary = (entries, goal, range) => {
  const all = [...entries].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id);
  let t = null;
  const withTrend = all.map(e => { t = t === null ? e.kg : t + 0.25 * (e.kg - t); return { ...e, trend: round(t, 2) }; });
  const last = withTrend[withTrend.length - 1];
  let rate = null;
  if (withTrend.length >= 2) {
    const cut = addDays(last.date, -28), win = withTrend.filter(e => e.date >= cut);
    const days = win.length >= 2 ? daysBetween(win[0].date, last.date) : 0;
    if (days > 0) rate = round((last.trend - win[0].trend) / days * 7, 2);
  }
  let eta = null;
  if (last && goal && goal.kg != null && rate && (goal.kg - last.trend) / rate > 0) eta = addDays(last.date, Math.round((goal.kg - last.trend) / rate * 7));
  const start = TH.rangeStart(range || 'all');
  return {
    entries: withTrend.filter(e => e.date >= start),
    current: last ? last.kg : null, trend: last ? last.trend : null,
    start: withTrend[0] ? withTrend[0].kg : null, change: last ? round(last.trend - withTrend[0].kg, 1) : null,
    rate, goal: goal && goal.kg != null ? goal.kg : null, goal_date: goal ? goal.date : null, eta
  };
};

/* =========================================================
   Demo backend: same operations as the REST API, in memory.
   ========================================================= */
const EXERCISES = [
 ['Barbell Back Squat','Quads','Barbell'],['Front Squat','Quads','Barbell'],['Goblet Squat','Quads','Dumbbell'],['Leg Press','Quads','Machine'],
 ['Bulgarian Split Squat','Quads','Dumbbell'],['Walking Lunge','Quads','Dumbbell'],['Conventional Deadlift','Hamstrings','Barbell'],['Romanian Deadlift','Hamstrings','Barbell'],
 ['Lying Leg Curl','Hamstrings','Machine'],['Hip Thrust','Glutes','Barbell'],['Standing Calf Raise','Calves','Machine'],['Barbell Bench Press','Chest','Barbell'],
 ['Incline Dumbbell Press','Chest','Dumbbell'],['Push-up','Chest','Bodyweight'],['Cable Fly','Chest','Cable'],['Overhead Press','Shoulders','Barbell'],
 ['Dumbbell Lateral Raise','Shoulders','Dumbbell'],['Face Pull','Shoulders','Cable'],['Pull-up','Back','Bodyweight'],['Lat Pulldown','Back','Cable'],
 ['Barbell Row','Back','Barbell'],['Seated Cable Row','Back','Cable'],['Single-arm Dumbbell Row','Back','Dumbbell'],['Barbell Curl','Biceps','Barbell'],
 ['Hammer Curl','Biceps','Dumbbell'],['Triceps Pushdown','Triceps','Cable'],['Dips','Triceps','Bodyweight'],['Plank','Core','Bodyweight'],
 ['Hanging Leg Raise','Core','Bodyweight'],['Cable Woodchop','Core','Cable'],['Kettlebell Swing','Full body','Kettlebell'],['Rowing Machine','Full body','Machine'],
 ['Assault Bike','Full body','Machine'],['Burpee','Full body','Bodyweight'],
 ['Glute Bridge','Glutes','Bodyweight'],['Dumbbell Romanian Deadlift','Hamstrings','Dumbbell'],['Step-up','Quads','Dumbbell'],['Dead Bug','Core','Bodyweight'],
 ['Side Plank','Core','Bodyweight'],['Bird Dog','Core','Bodyweight'],['Dumbbell Shoulder Press','Shoulders','Dumbbell'],['Dumbbell Bench Press','Chest','Dumbbell']
];

function seed() {
  let r = 42; const rnd = () => { r |= 0; r = r + 0x6D2B79F5 | 0; let t = Math.imul(r ^ r >>> 15, 1 | r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const db = { seq: 1000, users: [], links: [], exercises: [], workouts: [], sessions: [], weighins: [], reports: [],
    switches: Object.fromEntries(TH.MODULES.map(m => [m.key, m.def])),
    billing: { free_clients: 2, price_per_client: 2, solo_annual_price: 39.99, stripe_publishable: '', stripe_secret: '', stripe_price_id: '', stripe_webhook: '' },
    settings: { allow_registration: true, approve_trainers: true, energy_unit: 'kj' } };
  const T0 = addDays(today(), -84);
  const U = (id, name, role, extra = {}) => { const u = { id, name, email: name.split(' ')[0].toLowerCase() + '@example.com', role, status: 'active', created: addDays(T0, -ri(5, 60)), energy: 'kj', goal: null, hidden: [], sub_status: 'none', ...extra }; db.users.push(u); return u; };
  U(1, 'Casey (you)', 'admin', { email: 'admin@example.com' });
  const sam = U(2, 'Sam Taylor', 'trainer', { invite_code: 'SAM123', bio: 'Strength coach, Brisbane CBD' });
  const mia = U(3, 'Mia Nguyen', 'client'), jack = U(4, 'Jack Wilson', 'client'), priya = U(5, 'Priya Sharma', 'client'), tom = U(6, 'Tom Brennan', 'client');
  const alex = U(7, 'Alex Morgan', 'solo', { sub_status: 'active' });
  const kai = U(8, 'Kai Robinson', 'trainer', { invite_code: 'KAI777', bio: 'Hybrid and running coach, Gold Coast' });
  const ella = U(9, 'Ella Park', 'client');
  U(10, 'Jordan Lee', 'trainer', { status: 'pending', created: addDays(today(), -1), bio: 'Cert IV in Fitness, 6 years PT at a Fortitude Valley gym. Wants to bring 12 clients.' });
  U(11, 'Ruby Chen', 'trainer', { status: 'pending', created: today(), bio: 'Pilates and strength for women 40+. Northside, Brisbane.' });
  const spam = U(12, 'FitDeals4U', 'solo', { created: addDays(today(), -3) });
  U(13, 'Noah Harris', 'solo', { created: addDays(today(), -10), sub_status: 'trial' });
  db.seq = 100;
  for (const c of [mia, jack, priya, tom]) db.links.push({ trainer: 2, client: c.id, status: 'active', created: addDays(T0, -ri(1, 20)) });
  db.links.push({ trainer: 8, client: ella.id, status: 'active', created: addDays(T0, 10) });

  EXERCISES.forEach(([name, muscle, equipment], i) => db.exercises.push({ id: 200 + i, name, muscle, equipment, video: '', instructions: '', status: 'approved', author: 1 }));
  db.exercises.push({ id: 260, name: 'Landmine Press', muscle: 'Shoulders', equipment: 'Barbell', video: 'https://example.com/landmine-press.mp4', instructions: 'Half-kneeling, press the bar up and away, keep ribs down.', status: 'pending', author: 2, created: addDays(today(), -2) });
  db.exercises.push({ id: 261, name: 'Sled Push', muscle: 'Full body', equipment: 'Sled', video: 'https://example.com/sled.mp4', instructions: 'Low hips, drive through the balls of the feet for 20 m.', status: 'pending', author: 8, created: today() });
  const ex = n => db.exercises.find(e => e.name === n).id;

  const plans = {
    'Upper body A': [['Barbell Bench Press', 4, '6-8', 60], ['Barbell Row', 4, '8', 50], ['Overhead Press', 3, '8-10', 35], ['Lat Pulldown', 3, '10-12', 45], ['Dumbbell Lateral Raise', 3, '12-15', 8]],
    'Lower body A': [['Barbell Back Squat', 4, '5', 80], ['Romanian Deadlift', 3, '8', 70], ['Bulgarian Split Squat', 3, '10', 16], ['Lying Leg Curl', 3, '12', 35], ['Standing Calf Raise', 3, '15', 60]],
    'Full body conditioning': [['Kettlebell Swing', 4, '15', 20], ['Goblet Squat', 3, '12', 24], ['Push-up', 3, '12', 0], ['Rowing Machine', 1, '500 m', 0]],
  };
  const wids = {}; let wid = 300;
  for (const [title, rows] of Object.entries(plans)) {
    db.workouts.push({ id: wid, title, notes: 'Keep 1-2 reps in reserve on every working set.', author: 2, is_template: title === 'Full body conditioning', assigned: [],
      items: rows.map((r, i) => ({ exercise_id: ex(r[0]), sets: r[1], reps: r[2], weight_kg: r[3] || null, rest_sec: 90, superset: '', notes: i === 0 ? 'Warm up with 2 lighter sets first.' : '' })) });
    wids[title] = wid++;
  }
  db.workouts.find(w => w.id === wids['Upper body A']).assigned = [3, 4, 5];
  db.workouts.find(w => w.id === wids['Lower body A']).assigned = [3, 4, 5];
  db.workouts.find(w => w.id === wids['Full body conditioning']).assigned = [6];
  db.workouts.push({ id: 310, title: 'Alex push day', notes: '', author: 7, is_template: false, assigned: [], items: plans['Upper body A'].slice(0, 3).map(r => ({ exercise_id: ex(r[0]), sets: r[1], reps: r[2], weight_kg: r[3], rest_sec: 120, superset: '', notes: '' })) });
  db.workouts.push({ id: 311, title: 'Hybrid engine', notes: 'Intervals: 40 s on / 20 s off.', author: 8, is_template: false, assigned: [9], items: [['Assault Bike', 5, '40 s'], ['Kettlebell Swing', 4, '20'], ['Burpee', 4, '10']].map(r => ({ exercise_id: ex(r[0]), sets: r[1], reps: r[2], weight_kg: null, rest_sec: 20, superset: 'A', notes: '' })) });

  const people = { 3: [0.55, 3, 'Upper body A', 'Lower body A'], 4: [1.15, 3, 'Upper body A', 'Lower body A'], 5: [0.7, 2, 'Upper body A', 'Lower body A'], 6: [0.9, 2, 'Full body conditioning', 'Full body conditioning'], 7: [1.0, 3, 'Upper body A', 'Lower body A'] };
  let sid = 1;
  for (const [uid, [str, perWeek, a, b]] of Object.entries(people)) {
    let n = 0;
    for (let day = 0; day < 84; day++) {
      const date = addDays(T0, day), dow = parseDay(date).getDay();
      const go = perWeek === 3 ? [1, 3, 5].includes(dow) : [2, 5].includes(dow);
      if (!go || ri(1, 10) === 1) continue;
      const title = n % 2 === 0 ? a : b, prog = 1 + 0.12 * day / 84, sets = [];
      for (const r of plans[title]) for (let s = 1; s <= r[1]; s++) {
        let reps = parseInt(r[2], 10); reps = reps ? Math.max(1, reps + ri(0, 2) - (s > 2 ? 1 : 0)) : 1;
        sets.push({ exercise_id: ex(r[0]), reps, kg: r[3] ? Math.round(r[3] * str * prog / 2.5) * 2.5 : 0 });
      }
      db.sessions.push({ id: sid++, user: +uid, workout: +uid === 7 ? null : wids[title], date: date + 'T0' + ri(6, 8) + ':00', sets });
      n++;
    }
  }
  let wi = 1;
  const weights = { 3: [72, -0.45, 63], 4: [96, -0.6, 88], 5: [68, -0.25, 64], 6: [84, -0.35, 78], 7: [79, 0.15, 82], 9: [61, -0.1, 59] };
  for (const [uid, [w0, perWk, goal]] of Object.entries(weights)) {
    for (let day = 0; day <= 84; day++) if (ri(1, 10) <= 6) db.weighins.push({ id: wi++, user: +uid, date: addDays(T0, day), kg: round(w0 + perWk * day / 7 + ri(-8, 8) / 10, 1) });
    db.users.find(u => u.id === +uid).goal = { kg: goal, date: addDays(today(), 112) };
  }
  db.reports.push({ id: 1, type: 'exercise', target: ex('Burpee'), reporter: 3, reason: 'Demo video link is broken.', created: addDays(today(), -1), status: 'open' });
  db.reports.push({ id: 2, type: 'user', target: spam.id, reporter: 7, reason: 'Sending spam buddy requests with supplement links.', created: today(), status: 'open' });
  db.reports.push({ id: 3, type: 'workout', target: 311, reporter: 9, reason: 'Rest times seem too short for me. (Probably a question for my coach.)', created: addDays(today(), -4), status: 'open' });
  db.v = 12;
  for (const h of (TH.SEED_HOOKS || [])) h(db, { rnd, ri, T0, ex, wids });
  return db;
}

TH.MockAPI = function () {
  const KEY = 'trainer-hub-demo-v12';
  let db; try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
  if (!db || !db.users || db.v !== 12) db = seed();
  let me = 1;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
  const id = () => ++db.seq;
  const user = i => db.users.find(u => u.id === +i);
  const fail = (msg) => { throw new Error(msg); };
  const role = () => user(me).role;
  const clientsOf = t => db.links.filter(l => l.trainer === +t && l.status === 'active').map(l => l.client);
  const trainersOf = c => db.links.filter(l => l.client === +c && l.status === 'active').map(l => l.trainer);
  const canView = t => +t === me || role() === 'admin' || clientsOf(me).includes(+t);
  const need = (...roles) => { if (!roles.includes(role())) fail('Your account type cannot do this.'); };
  // Solo users without an active membership lose the modules the admin marked premium.
  const lockedFor = uid => { const u = user(uid); return u && u.role === 'solo' && u.sub_status !== 'active' ? (db.premium || TH.PREMIUM_DEFAULT).filter(k => TH.moduleOn(k, db.switches)) : []; };
  const modsFor = uid => {
    const hidden = trainersOf(uid).flatMap(t => user(t).hidden || []), locked = lockedFor(uid);
    return Object.fromEntries(TH.MODULES.map(m => [m.key, TH.moduleOn(m.key, db.switches) && (m.core || (!hidden.includes(m.key) && !locked.includes(m.key)))]));
  };
  const billing = t => {
    const active = clientsOf(t).length, billable = Math.max(0, active - db.billing.free_clients);
    const mode = !db.billing.stripe_secret || !db.billing.stripe_price_id ? 'stub' : db.billing.stripe_secret.startsWith('sk_live_') ? 'live' : 'test';
    return { mode, active_clients: active, free_clients: db.billing.free_clients, billable_clients: billable, price_per_client: db.billing.price_per_client, monthly_total: round(billable * db.billing.price_per_client, 2), status: user(t).sub_status || 'none' };
  };
  const setsFor = (uid, exId) => db.sessions.filter(s => s.user === +uid).flatMap(s => s.sets.filter(x => !exId || x.exercise_id === +exId).map(x => ({ ...x, date: s.date })));
  const exName = i => (db.exercises.find(e => e.id === +i) || {}).name || 'Exercise';
  const pubUser = u => ({ id: u.id, name: u.name, email: u.email, role: u.role, status: u.status, created: u.created, bio: u.bio || '', photo: (db.photos || {})[u.id] || null });
  const wOut = w => ({ ...w, trainer_id: w.author, assigned_to: w.assigned, items: w.items.map(it => ({ ...it, exercise_name: exName(it.exercise_id) })) });
  const ok = v => { save(); return Promise.resolve(JSON.parse(JSON.stringify(v))); };
  const run = fn => { try { return ok(fn()); } catch (e) { return Promise.reject(e); } };

  const api = {
    _ctx: () => ({ db, me, user, lockedFor, role, clientsOf, trainersOf, canView, need, modsFor, fail, id, save, setsFor, exName, run, ok, pubUser, billing }),
    demo: true,
    reset() { db = seed(); save(); },
    switchUser(i) { me = +i; },
    demoUsers() { return ok(db.users.filter(u => u.status !== 'pending').map(pubUser)); },
    me: () => run(() => { const u = user(me); return { ...pubUser(u), energy_unit: u.energy, goal: u.goal, invite_code: u.invite_code, trainers: trainersOf(me).map(t => ({ id: t, name: user(t).name })), modules: modsFor(me), locked: lockedFor(me), billing: u.role === 'trainer' ? billing(me) : null, subscription: u.role === 'solo' ? { status: u.sub_status, price: db.billing.solo_annual_price } : null }; }),
    updateMe: d => run(() => { const u = user(me); if (d.energy_unit) u.energy = d.energy_unit; if ('goal_weight_kg' in d) u.goal = { kg: d.goal_weight_kg === '' ? null : +d.goal_weight_kg, date: d.goal_date || null }; if (d.name) u.name = d.name; return true; }),

    /* admin */
    adminOverview: () => run(() => { need('admin');
      const count = r => db.users.filter(u => u.role === r && u.status === 'active').length;
      const mrr = db.users.filter(u => u.role === 'trainer' && u.status === 'active').reduce((a, t) => a + billing(t.id).monthly_total, 0);
      const solo = db.users.filter(u => u.role === 'solo' && u.sub_status === 'active').length;
      return { trainers: count('trainer'), clients: count('client'), solo: count('solo'), sessions_30d: db.sessions.filter(s => s.date.slice(0, 10) >= addDays(today(), -30)).length,
        trainer_mrr: round(mrr, 2), solo_arr: round(solo * db.billing.solo_annual_price, 2), modules_on: TH.MODULES.filter(m => TH.moduleOn(m.key, db.switches)).length,
        pending: { trainers: db.users.filter(u => u.status === 'pending').length, exercises: db.exercises.filter(e => e.status === 'pending').length, reports: db.reports.filter(r => r.status === 'open').length },
        recent: [...db.users].sort((a, b) => a.created < b.created ? 1 : -1).slice(0, 5).map(pubUser) }; }),
    modules: () => run(() => ({ switches: { ...db.switches } })),
    saveModules: sw => run(() => { need('admin'); for (const m of TH.MODULES) db.switches[m.key] = m.core ? true : !!sw[m.key]; return true; }),
    users: () => run(() => { need('admin'); return db.users.map(u => ({ ...pubUser(u), trainers: trainersOf(u.id).map(t => user(t).name), clients: u.role === 'trainer' ? clientsOf(u.id).length : null, last: (db.sessions.filter(s => s.user === u.id).map(s => s.date).sort().pop() || null) })); }),
    updateUser: (uid, d) => run(() => { need('admin'); const u = user(uid); if (!u) fail('User not found.'); if (u.id === me) fail('You cannot change your own account here.');
      if (d.role && ['trainer', 'client', 'solo', 'admin'].includes(d.role)) { u.role = d.role; if (d.role !== 'trainer') db.links.filter(l => l.trainer === u.id).forEach(l => l.status = 'ended'); if (!['client', 'solo'].includes(d.role)) db.links.filter(l => l.client === u.id).forEach(l => l.status = 'ended'); if (d.role === 'trainer' && !u.invite_code) u.invite_code = u.name.slice(0, 3).toUpperCase() + (100 + u.id); }
      if (d.status && ['active', 'suspended'].includes(d.status)) u.status = d.status; return true; }),
    createUser: d => run(() => { need('admin'); if (!/^\S+@\S+\.\S+$/.test(d.email || '')) fail('Enter a valid email.'); if (db.users.some(u => u.email === d.email)) fail('That email is already used.');
      const u = { id: id(), name: d.name || d.email.split('@')[0], email: d.email, role: d.role || 'client', status: 'active', created: today(), energy: 'kj', goal: null, hidden: [], sub_status: 'none' };
      if (u.role === 'trainer') u.invite_code = u.name.slice(0, 3).toUpperCase() + (100 + u.id); db.users.push(u); return pubUser(u); }),
    links: () => run(() => { need('admin'); return db.links.map(l => ({ ...l, trainer_name: user(l.trainer).name, client_name: user(l.client).name })); }),
    link: (t, c) => run(() => { if (role() === 'trainer') t = me; else need('admin');
      if (user(t)?.role !== 'trainer') fail('Pick a trainer.'); const cu = user(c); if (!cu || !['client', 'solo'].includes(cu.role)) fail('Only client or solo accounts can be linked.');
      if (cu.role === 'solo') cu.role = 'client';
      const l = db.links.find(x => x.trainer === +t && x.client === +c); if (l) { l.status = 'active'; } else db.links.push({ trainer: +t, client: +c, status: 'active', created: today() }); return true; }),
    unlink: (t, c) => run(() => { if (role() === 'trainer') t = me; else need('admin');
      const l = db.links.find(x => x.trainer === +t && x.client === +c); if (l) l.status = 'ended';
      db.workouts.filter(w => w.author === +t).forEach(w => w.assigned = w.assigned.filter(x => x !== +c)); return true; }),
    moderation: () => run(() => { need('admin');
      const tgt = r => r.type === 'exercise' ? exName(r.target) : r.type === 'user' ? (user(r.target) || {}).name : r.type === 'workout' ? (db.workouts.find(w => w.id === r.target) || {}).title : (TH.REPORT_NAMES && TH.REPORT_NAMES[r.type] ? TH.REPORT_NAMES[r.type](db, r.target) : '');
      return { trainers: db.users.filter(u => u.status === 'pending').map(pubUser),
        exercises: db.exercises.filter(e => e.status === 'pending').map(e => ({ ...e, author_name: user(e.author).name })),
        reports: db.reports.map(r => ({ ...r, target_name: tgt(r), reporter_name: user(r.reporter).name, target_status: r.type === 'user' ? user(r.target)?.status : r.type === 'exercise' ? db.exercises.find(e => e.id === r.target)?.status : 'active' })) }; }),
    moderate: (type, itemId, action) => run(() => { need('admin');
      if (type === 'trainer') { const u = user(itemId); if (action === 'approve') { u.status = 'active'; u.invite_code = u.invite_code || u.name.slice(0, 3).toUpperCase() + (100 + u.id); } else { u.status = 'suspended'; u.role = 'solo'; } }
      if (type === 'exercise') { const e = db.exercises.find(x => x.id === +itemId); e.status = action === 'approve' ? 'approved' : 'rejected'; }
      if (type === 'report') { const r = db.reports.find(x => x.id === +itemId);
        if (action === 'remove' && r.type === 'exercise') db.exercises.find(e => e.id === r.target).status = 'rejected';
        if (action === 'suspend' && r.type === 'user') user(r.target).status = 'suspended';
        r.status = action === 'dismiss' ? 'dismissed' : 'actioned'; r.resolved = today(); }
      return true; }),
    report: (type, target, reason) => run(() => { if (!reason) fail('Tell us what is wrong.'); db.reports.push({ id: id(), type, target: +target, reporter: me, reason, created: today(), status: 'open' }); return true; }),
    billingSettings: () => run(() => { need('admin'); const b = { ...db.billing }; b.stripe_secret = b.stripe_secret ? '••••' + b.stripe_secret.slice(-4) : ''; b.stripe_webhook = b.stripe_webhook ? '••••' + b.stripe_webhook.slice(-4) : ''; return { ...b, premium: db.premium || TH.PREMIUM_DEFAULT, settings: db.settings, trainers: db.users.filter(u => u.role === 'trainer' && u.status === 'active').map(t => ({ id: t.id, name: t.name, ...billing(t.id) })) }; }),
    saveBillingSettings: d => run(() => { need('admin');
      for (const k of ['free_clients', 'price_per_client', 'solo_annual_price']) if (d[k] !== undefined) db.billing[k] = Math.max(0, +d[k]);
      if (Array.isArray(d.premium)) db.premium = d.premium.filter(k => TH.modByKey[k] && !TH.modByKey[k].core);
      for (const k of ['stripe_publishable', 'stripe_price_id']) if (d[k] !== undefined) db.billing[k] = String(d[k]).trim();
      for (const k of ['stripe_secret', 'stripe_webhook']) if (d[k] && !String(d[k]).startsWith('••••')) db.billing[k] = String(d[k]).trim();
      if (d.settings) Object.assign(db.settings, d.settings); return true; }),

    /* library + workouts */
    exercises: () => run(() => db.exercises.filter(e => e.status === 'approved' || (e.author === me && e.status === 'pending') || role() === 'admin' && e.status !== 'rejected').map(e => ({ ...e, author_name: user(e.author).name })).sort((a, b) => a.name.localeCompare(b.name))),
    createExercise: d => run(() => { need('trainer', 'admin'); if (!d.name) fail('Name is required.');
      const e = { id: id(), name: d.name, muscle: d.muscle || '', equipment: d.equipment || '', video: d.video || '', instructions: d.instructions || '', status: role() === 'admin' ? 'approved' : 'pending', author: me, created: today() };
      db.exercises.push(e); return e; }),
    deleteExercise: exId => run(() => { need('admin'); const e = db.exercises.find(x => x.id === +exId); if (e) e.status = 'rejected'; return true; }),
    workouts: () => run(() => { const r = role();
      const list = r === 'admin' ? db.workouts : r === 'trainer' ? db.workouts.filter(w => w.author === me && !w.program) : db.workouts.filter(w => w.assigned.includes(me) || w.author === me || (TH.extraWorkouts ? TH.extraWorkouts(db, me) : []).includes(w.id));
      return list.filter(w => !w.deleted).map(wOut); }),
    saveWorkout: w => run(() => { need('trainer', 'admin', 'solo'); if (!w.title) fail('Give the workout a name.');
      const items = (w.items || []).filter(i => i.exercise_id).map(i => ({ exercise_id: +i.exercise_id, sets: Math.max(1, Math.min(20, +i.sets || 3)), reps: String(i.reps || '10'), weight_kg: i.weight_kg === '' || i.weight_kg == null ? null : +i.weight_kg, rest_sec: +i.rest_sec || 0, superset: i.superset || '', notes: i.notes || '' }));
      const allowed = role() === 'admin' ? db.users.filter(u => ['client', 'solo'].includes(u.role)).map(u => u.id) : clientsOf(me);
      const assigned = (w.assigned_to || []).map(Number).filter(x => allowed.includes(x));
      let row = w.id && db.workouts.find(x => x.id === +w.id);
      if (row && row.author !== me && role() !== 'admin') fail('You cannot edit this workout.');
      if (!row) { row = { id: id(), author: me, assigned: [] }; db.workouts.push(row); }
      Object.assign(row, { title: w.title, notes: w.notes || '', is_template: !!w.is_template, items, assigned: role() === 'solo' ? [] : assigned });
      return wOut(row); }),
    deleteWorkout: wId => run(() => { const w = db.workouts.find(x => x.id === +wId); if (!w || (w.author !== me && role() !== 'admin')) fail('You cannot delete this workout.'); w.deleted = true; return true; }),

    /* trainer */
    clients: () => run(() => { need('trainer'); return clientsOf(me).map(c => { const u = user(c), ws = TH.weightSummary(db.weighins.filter(w => w.user === c), u.goal);
      return { ...pubUser(u), last_workout: db.sessions.filter(s => s.user === c).map(s => s.date).sort().pop() || null, trend: ws.trend, rate: ws.rate, sessions_4w: db.sessions.filter(s => s.user === c && s.date.slice(0, 10) >= addDays(today(), -28)).length }; }); }),
    addClient: (email, name) => run(() => { need('trainer'); if (!/^\S+@\S+\.\S+$/.test(email || '')) fail('Enter a valid email.');
      let u = db.users.find(x => x.email === email);
      if (u && !['client', 'solo'].includes(u.role)) fail('That person is not a client account.');
      if (!u) { u = { id: id(), name: name || email.split('@')[0], email, role: 'client', status: 'active', created: today(), energy: 'kj', goal: null, hidden: [], sub_status: 'none' }; db.users.push(u); }
      u.role = 'client'; const l = db.links.find(x => x.trainer === me && x.client === u.id); if (l) l.status = 'active'; else db.links.push({ trainer: me, client: u.id, status: 'active', created: today() }); return pubUser(u); }),
    hiddenModules: () => run(() => user(me).hidden || []),
    saveHiddenModules: keys => run(() => { need('trainer'); user(me).hidden = keys.filter(k => TH.modByKey[k] && !TH.modByKey[k].core); return true; }),
    billing: () => run(() => { need('trainer'); return billing(me); }),
    checkout: () => run(() => { need('trainer'); user(me).sub_status = 'active'; return { mode: billing(me).mode }; }),

    /* client / solo */
    joinTrainer: code => run(() => { const t = db.users.find(u => u.role === 'trainer' && u.status === 'active' && (u.invite_code || '').toUpperCase() === String(code).trim().toUpperCase()); if (!t) fail('That trainer code was not found.');
      const u = user(me); if (!['client', 'solo'].includes(u.role)) fail('Only clients can join a trainer.'); u.role = 'client'; const l = db.links.find(x => x.trainer === t.id && x.client === me); if (l) l.status = 'active'; else db.links.push({ trainer: t.id, client: me, status: 'active', created: today() }); return t.name; }),
    sessions: (uid = me, n = 10) => run(() => { if (!canView(uid)) fail('You cannot see this person.');
      return db.sessions.filter(s => s.user === +uid).sort((a, b) => a.date < b.date ? 1 : -1).slice(0, n).map(s => ({ id: s.id, date: s.date, workout: s.workout ? (db.workouts.find(w => w.id === s.workout) || {}).title : 'Freestyle workout', set_count: s.sets.length, volume: round(s.sets.reduce((a, x) => a + x.kg * x.reps, 0), 0) })); }),
    logSession: d => run(() => { const before = {}; for (const s of d.sets) if (!(s.exercise_id in before)) before[s.exercise_id] = TH.bestFromSets(setsFor(me, s.exercise_id));
      const row = { id: id(), user: me, workout: d.workout_id || null, date: today() + 'T' + pad(new Date().getHours()) + ':' + pad(new Date().getMinutes()), sets: d.sets.map(s => ({ exercise_id: +s.exercise_id, reps: +s.reps || 0, kg: +s.weight_kg || 0 })) };
      db.sessions.push(row);
      const pbs = []; for (const [exId, b] of Object.entries(before)) { const now = TH.bestFromSets(setsFor(me, exId)); if (now.e1rm > b.e1rm && b.e1rm > 0) pbs.push({ name: exName(exId), e1rm: now.e1rm, was: b.e1rm }); }
      return { id: row.id, sets: row.sets.length, volume: round(row.sets.reduce((a, x) => a + x.kg * x.reps, 0), 0), pbs }; }),
    lastSets: exId => run(() => { const s = db.sessions.filter(x => x.user === me && x.sets.some(y => y.exercise_id === +exId)).sort((a, b) => a.date < b.date ? 1 : -1)[0]; return s ? s.sets.filter(y => y.exercise_id === +exId) : []; }),
    progressList: (uid = me) => run(() => { if (!canView(uid)) fail('You cannot see this person.'); const c = {}; for (const s of setsFor(uid)) c[s.exercise_id] = (c[s.exercise_id] || 0) + 1;
      return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ exercise_id: +k, name: exName(k), sets: v })); }),
    series: (uid, exId, range) => run(() => { if (!canView(uid)) fail('You cannot see this person.'); const sets = setsFor(uid, exId); return { name: exName(exId), points: TH.seriesFromSets(sets, range), best: TH.bestFromSets(sets) }; }),
    bests: (uid = me) => run(() => { if (!canView(uid)) fail('You cannot see this person.'); const ids = [...new Set(setsFor(uid).map(s => s.exercise_id))]; return ids.map(i => ({ exercise_id: i, name: exName(i), ...TH.bestFromSets(setsFor(uid, i)) })).sort((a, b) => b.e1rm - a.e1rm); }),
    weighins: (uid = me, range = 'all') => run(() => { if (!canView(uid)) fail('You cannot see this person.'); if (!modsFor(uid).weight_loss) fail('This feature is switched off.'); return TH.weightSummary(db.weighins.filter(w => w.user === +uid), user(uid).goal, range); }),
    addWeighin: (kg, date) => run(() => { kg = +kg; if (!(kg >= 20 && kg <= 400)) fail('Weight must be between 20 and 400 kg.'); db.weighins.push({ id: id(), user: me, date: date || today(), kg: round(kg, 1) }); return true; }),
    person: uid => run(() => { if (!canView(uid)) fail('You cannot see this person.'); const u = user(uid); return { ...pubUser(u), goal: u.goal, modules: modsFor(uid) }; }),
  };
  return api;
};

/* =========================================================
   WordPress backend: the plugin's REST API (cookie + nonce auth).
   ========================================================= */
TH.RestAPI = function (cfg) {
  const call = async (method, path, body) => {
    const sep = cfg.root.includes('?') ? '&' : '?';
    const res = await fetch(cfg.root + path.replace('?', sep), { method, credentials: 'same-origin', headers: { 'X-WP-Nonce': cfg.nonce, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Something went wrong.');
    return data;
  };
  const G = p => call('GET', p), P = (p, b) => call('POST', p, b || {}), U = (p, b) => call('PUT', p, b || {}), D = p => call('DELETE', p);
  const mapWorkout = w => ({ ...w, author: w.trainer_id, assigned: w.assigned_to });
  const mapWeight = s => ({ entries: s.entries.map(e => ({ id: e.id, date: e.date, kg: e.weight_kg, trend: e.trend_kg })), current: s.current_kg, trend: s.trend_kg, start: s.start_kg, change: s.change_kg, rate: s.weekly_rate_kg, goal: s.goal_weight_kg, goal_date: s.goal_date, eta: s.projected_goal_date });
  const mapSets = s => ({ ...s, kg: +s.weight_kg, reps: +s.reps });
  return {
    demo: false,
    me: async () => { const m = await G('/me'); return { ...m, goal: m.goal ? { kg: m.goal.goal_weight_kg, date: m.goal.goal_date } : null, subscription: m.subscription ? { ...m.subscription, price: cfg.solo_price } : null }; },
    updateMe: d => call('PATCH', '/me', d),
    adminOverview: () => G('/admin/overview'),
    modules: () => G('/admin/modules'),
    saveModules: sw => U('/admin/modules', { switches: sw }),
    users: () => G('/admin/users'),
    updateUser: (id, d) => call('PATCH', '/admin/users/' + id, d),
    createUser: d => P('/admin/users', d),
    links: () => G('/admin/links'),
    link: (t, c) => P('/admin/links', { trainer: t, client: c }),
    unlink: (t, c) => P('/admin/links/end', { trainer: t, client: c }),
    moderation: () => G('/admin/moderation'),
    moderate: (type, id, action) => P('/admin/moderation', { type, id, action }),
    report: (type, target, reason) => P('/reports', { type, target, reason }),
    billingSettings: () => G('/admin/billing'),
    saveBillingSettings: d => U('/admin/billing', d),
    exercises: async () => (await G('/exercises?per_page=200&include_pending=1')).map(e => ({ ...e, muscle: e.muscle_group, video: e.video_url, author: e.created_by })),
    createExercise: d => P('/exercises', { name: d.name, muscle_group: d.muscle, equipment: d.equipment, video_url: d.video, instructions: d.instructions }),
    deleteExercise: id => D('/exercises/' + id),
    workouts: async () => (await G('/workouts')).map(mapWorkout),
    saveWorkout: async w => mapWorkout(w.id ? await U('/workouts/' + w.id, w) : await P('/workouts', w)),
    deleteWorkout: id => D('/workouts/' + id),
    clients: () => G('/clients'),
    addClient: (email, name) => P('/clients', { email, name }),
    hiddenModules: () => G('/trainer/hidden-modules'),
    saveHiddenModules: keys => U('/trainer/hidden-modules', { modules: keys }),
    billing: () => G('/billing'),
    checkout: async () => { const r = await P('/billing/checkout', { return_url: location.href }); if (r.mode !== 'stub') location.href = r.url; return r; },
    joinTrainer: async code => { const r = await P('/trainer/join', { code }); return (r.trainers[0] || {}).name; },
    sessions: async (uid, n = 10) => (await G(`/sessions?user_id=${uid}&per_page=${n}`)).map(s => ({ ...s, date: s.started_at, volume: s.volume_kg })),
    logSession: d => P('/sessions', { client_ref: 'web-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8), ...d }),
    lastSets: async exId => (await G('/progress/last-sets/' + exId)).map(mapSets),
    progressList: uid => G('/progress/exercises?user_id=' + uid),
    series: (uid, exId, range) => G(`/progress/exercises/${exId}?user_id=${uid}&range=${range}`),
    bests: async uid => (await G('/progress/bests?user_id=' + uid)).sort((a, b) => b.e1rm - a.e1rm),
    weighins: async (uid, range = 'all') => mapWeight(await G(`/weighins?user_id=${uid}&range=${range}`)),
    addWeighin: (kg, date) => P('/weighins', { weight_kg: kg, date }),
    person: uid => G('/people/' + uid),
  };
};
}
