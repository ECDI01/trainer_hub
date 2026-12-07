/* Batch 2 features: meal planner, shopping list, barcode scanning, check-ins, habits. */
{
const TH = window.TH, { esc, today, addDays, daysBetween, fmtDate, round } = TH;

/* ---------- shared helpers ---------- */
TH.POINTS.habit = 5;
TH.AISLES = { Fruit: 'Fruit and veg', Vegetables: 'Fruit and veg', Protein: 'Meat, fish and eggs', Dairy: 'Dairy', Grains: 'Bread, rice and pasta', Legumes: 'Tins and pantry', Pantry: 'Tins and pantry', Packaged: 'Packaged foods' };
TH.AISLE_ORDER = ['Fruit and veg', 'Meat, fish and eggs', 'Dairy', 'Bread, rice and pasta', 'Tins and pantry', 'Packaged foods', 'Other'];
TH.QTYPES = { scale: 'Scale 1–10', yesno: 'Yes / no', number: 'Number', text: 'Written answer' };
TH.DOW = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
TH.dow = s => (TH.parseDay(s).getDay() + 6) % 7 + 1; // Monday = 1 … Sunday = 7
/** The check-in date that is currently open: the latest `dow` on or before today, never before the form existed. */
TH.dueDate = (dow, created, from = today()) => { const d = addDays(from, -((TH.dow(from) - dow + 7) % 7)); return d < created ? null : d; };
/** Streak of consecutive days ending today (or yesterday, so an unticked today doesn't break it yet). */
TH.dayStreak = (days, from = today()) => { const set = new Set(days); let k = set.has(from) ? from : addDays(from, -1), n = 0; while (set.has(k)) { n++; k = addDays(k, -1); } return n; };
TH.bestStreak = days => { const set = new Set(days); let best = 0; for (const k of set) if (!set.has(addDays(k, -1))) { let n = 0, x = k; while (set.has(x)) { n++; x = addDays(x, 1); } best = Math.max(best, n); } return best; };
TH.shopAmount = (grams, f) => { const g = Math.ceil(grams / 10) * 10; if (!f.serving_g || /^\d/.test(f.serving_label || '')) return `${g.toLocaleString('en-AU')} g`; const n = Math.ceil(grams / f.serving_g * 2) / 2; return `${g.toLocaleString('en-AU')} g (about ${n} × ${f.serving_label})`; };
TH.BADGES.push({ key: 'habit21', name: 'Habit formed', desc: 'Keep a habit going 21 days in a row', fn: s => [s.best_habit_streak, 21] });

/* Habit points, worked out from the habit log like every other point. */
let mockCtx = null;
TH.POINT_HOOKS = TH.POINT_HOOKS || [];
TH.POINT_HOOKS.push((d, ev) => {
  if (!mockCtx || !d.uid) return;
  const log = (mockCtx().db.habitlog || []).filter(h => h.user === d.uid);
  for (const h of log) ev.push({ date: h.date, pts: TH.POINTS.habit, why: 'Habit done' });
  const per = {}; for (const h of log) (per[h.habit] = per[h.habit] || []).push(h.date);
  d.extra_stats = { ...(d.extra_stats || {}), best_habit_streak: Math.max(0, ...Object.values(per).map(TH.bestStreak)) };
});

/* ---------- demo data ---------- */
const PACKAGED = [
  ['9300000000011', 'Protein bar, chocolate (sample)', 1600, 30, 15, 35, 60, '1 bar'], ['9300000000028', 'Wholegrain wheat biscuits (sample)', 1500, 12, 1.4, 67, 33, '2 biscuits'],
  ['9300000000035', 'Greek-style yoghurt pouch (sample)', 380, 8, 2.5, 6, 150, '1 pouch'], ['9300000000042', 'Rice crackers, original (sample)', 1700, 7.5, 2.5, 82, 25, '10 crackers'],
  ['9300000000059', 'Protein milk, chocolate (sample)', 300, 6.5, 1, 7, 500, '1 bottle'], ['9300000000066', 'Muesli, toasted (sample)', 1800, 10, 15, 58, 45, '½ cup'],
];
TH.SEED_HOOKS.push((db, { ri }) => {
  let fid = 600;
  for (const [barcode, name, kj, protein, fat, carbs, serving_g, serving_label] of PACKAGED) db.foods.push({ id: fid++, name, category: 'Packaged', kj, protein, fat, carbs, serving_g, serving_label, source: 'sample', barcode });
  db.foods.push({ id: fid++, name: 'Protein bar, cookie dough', category: 'Packaged', kj: 1550, protein: 21, fat: 14, carbs: 38, serving_g: 60, serving_label: '1 bar', source: 'user', barcode: '9300000000097', created_by: 7, created: addDays(today(), -1) });
  for (const f of db.foods) if (!('barcode' in f)) f.barcode = null;
  const food = n => db.foods.find(f => f.name === n).id, wk = TH.weekKey(today());
  // Meal plans
  db.mealplan = []; let mid = 1;
  const P = (user, date, meal, x, by) => db.mealplan.push({ id: mid++, user, date, meal, recipe_id: x.r || null, food_id: x.f ? food(x.f) : null, servings: x.r ? (x.s || 1) : null, grams: x.f ? x.g : null, by: by || user, logged: false });
  for (let d = 0; d < 7; d++) {
    const date = addDays(wk, d);
    P(3, date, 'breakfast', d % 2 ? { r: 700 } : { f: 'Rolled oats', g: 50 });
    if (d % 2 === 0) P(3, date, 'breakfast', { f: 'Milk, skim', g: 200 });
    P(3, date, 'lunch', d < 3 ? { r: 701, s: 1 } : { r: 704, s: 1 }, 2);
    P(3, date, 'dinner', [{ f: 'Salmon, cooked', g: 120 }, { r: 703 }, { f: 'Chicken breast, cooked', g: 150 }][d % 3], 2);
    if (d % 3 === 2) P(3, date, 'dinner', { f: 'Sweet potato, cooked', g: 150 });
    P(3, date, 'snacks', d % 2 ? { f: 'Greek yoghurt, low fat', g: 170 } : { f: 'Apple', g: 150 });
    P(7, date, 'breakfast', { r: 702 }); P(7, date, 'lunch', { r: 701 }); if (d < 5) P(7, date, 'dinner', { f: 'Lamb leg, roasted', g: 180 });
  }
  db.shopping = {};
  // Habits (Sam set two for Mia; she added her own)
  db.habits = []; db.habitlog = []; let hid = 1;
  const H = (user, title, by, days, rate) => { const h = { id: hid++, user, title, by, created: addDays(today(), -days), active: true }; db.habits.push(h);
    for (let d = days; d >= 1; d--) if (ri(1, 100) <= rate) db.habitlog.push({ habit: h.id, user, date: addDays(today(), -d) }); return h; };
  H(3, 'Drink 2 L of water', 2, 30, 85); H(3, 'Protein at every meal', 2, 30, 75);
  const steps = H(3, '8,000 steps', 3, 24, 0); for (let d = 22; d >= 1; d--) db.habitlog.push({ habit: steps.id, user: 3, date: addDays(today(), -d) });
  H(4, 'In bed by 10:30 pm', 2, 21, 60); H(5, '10 minutes of mobility', 2, 14, 70); H(7, 'Creatine every morning', 7, 40, 90); H(9, 'Walk after dinner', 8, 10, 80);
  db.habitlog.push({ habit: 1, user: 3, date: today() });
  // Check-ins: Sam's weekly form, due Sundays
  const qs = [['How was your energy this week?', 'scale'], ['How well did you sleep?', 'scale'], ['How hungry were you between meals?', 'scale'], ['Did you stick to your training plan?', 'yesno'], ['Biggest win this week', 'text'], ['Anything sore or worrying you?', 'text']].map(([q, type]) => ({ q, type }));
  db.checkinForms = [{ id: 1, trainer: 2, title: 'Weekly check-in', questions: qs, clients: [3, 4, 5], dow: 7, created: addDays(today(), -60) },
    { id: 2, trainer: 8, title: 'Sunday wrap-up', questions: [{ q: 'Rate your week', type: 'scale' }, { q: 'Kilometres run', type: 'number' }, { q: 'Notes for Kai', type: 'text' }], clients: [9], dow: 7, created: addDays(today(), -30) }];
  db.checkins = []; let cid = 1;
  const due0 = TH.dueDate(7, '2000-01-01');
  const wins = ['Hit every session', 'Squat felt smooth at 80 kg', 'Meal prepped on Sunday and it paid off', 'First unassisted chin-up', 'Kept protein up all week'], sore = ['', 'Left knee a bit tight after lunges', '', 'Lower back after deadlifts, eased by Tuesday', ''];
  const replies = ['Great week. Keep the same plan and we will add a set on squats.', 'Nice work. Swap lunges for split squats this week and tell me how the knee feels.', 'Love the meal prep. Same again.', 'Huge! We will add weighted chin-ups next block.'];
  for (const c of [3, 4, 5]) for (let w = 4; w >= 0; w--) {
    if ((c === 3 && w === 0) || (c === 5 && w === 0)) continue; // Mia and Priya have not done this week's yet
    const due = addDays(due0, -7 * w), i = (c + w) % 5;
    db.checkins.push({ id: cid++, form: 1, client: c, due, submitted: due, answers: [String(5 + ((c + w) % 4)), String(6 + ((c * w) % 4)), String(3 + (w % 4)), w % 3 ? 'Yes' : 'No', wins[i], sore[i]], reply: w === 0 ? '' : replies[(c + w) % 4], reviewed: w === 0 ? null : addDays(due, 1) });
  }
  db.checkins.push({ id: cid++, form: 2, client: 9, due: addDays(due0, -7), submitted: addDays(due0, -7), answers: ['8', '24', 'Long run felt easy'], reply: 'Good pacing. Add 2 km next Sunday.', reviewed: addDays(due0, -6) });
});

/* ---------- demo backend ---------- */
const baseMock = TH.MockAPI;
TH.MockAPI = function () {
  const api = baseMock();
  const X = () => api._ctx(); mockCtx = X;
  const R = fn => X().run(fn);
  const food = id => X().db.foods.find(f => f.id === +id);
  const recipe = id => X().db.recipes.find(r => r.id === +id);
  const canPlan = uid => { const { me, role, clientsOf } = X(); return +uid === me || (role() === 'trainer' && clientsOf(me).includes(+uid)) || role() === 'admin'; };
  const visibleFood = f => f.source !== 'user' || f.created_by === X().me;
  const perServe = r => TH.recipeNutrition(r, food).per;
  const itemOut = it => {
    if (it.recipe_id) { const r = recipe(it.recipe_id) || { title: 'Deleted recipe', servings: 1, ingredients: [] }, p = perServe(r), s = it.servings || 1;
      return { ...it, name: r.title, amount: `${s} serving${s === 1 ? '' : 's'}`, kj: round(p.kj * s, 0), protein: round(p.protein * s, 1), fat: round(p.fat * s, 1), carbs: round(p.carbs * s, 1) }; }
    const f = food(it.food_id) || { name: 'Deleted food', kj: 0, protein: 0, fat: 0, carbs: 0 }, k = it.grams / 100;
    return { ...it, name: f.name, amount: `${it.grams} g`, kj: round(f.kj * k, 0), protein: round(f.protein * k, 1), fat: round(f.fat * k, 1), carbs: round(f.carbs * k, 1) };
  };
  const habitOut = (h, uid) => { const { db, user } = X(); const days = db.habitlog.filter(l => l.habit === h.id).map(l => l.date), set = new Set(days);
    const last30 = Array.from({ length: 30 }, (_, i) => addDays(today(), -i)).filter(d => d >= h.created);
    return { id: h.id, title: h.title, by: h.by, by_name: h.by === uid ? 'You' : user(h.by).name, created: h.created, streak: TH.dayStreak(days), best: TH.bestStreak(days), done_today: set.has(today()),
      week: Array.from({ length: 7 }, (_, i) => set.has(addDays(today(), i - 6))), rate_30: last30.length ? Math.round(last30.filter(d => set.has(d)).length / last30.length * 100) : 0 }; };
  const formFor = (c) => X().db.checkinForms.filter(f => f.clients.includes(c) && !f.deleted);
  const ctxFor = (c, due) => { const { db } = X(); const from = addDays(due, -6);
    const ws = db.weighins.filter(w => w.user === c && w.date >= from && w.date <= due).sort((a, b) => a.date < b.date ? -1 : 1);
    const food = db.foodlog.filter(f => f.user === c && f.date >= from && f.date <= due), days = new Set(food.map(f => f.date)).size;
    const hab = db.habitlog.filter(h => h.user === c && h.date >= from && h.date <= due).length, habs = db.habits.filter(h => h.user === c && h.active).length;
    return { workouts: db.sessions.filter(s => s.user === c && s.date.slice(0, 10) >= from && s.date.slice(0, 10) <= due).length, weight_change: ws.length > 1 ? round(ws[ws.length - 1].kg - ws[0].kg, 1) : null,
      avg_kj: days ? Math.round(food.reduce((a, f) => a + f.kj, 0) / days) : null, habits_pct: habs ? Math.round(hab / (habs * 7) * 100) : null }; };
  const ciOut = ci => { const { db, user } = X(); const f = db.checkinForms.find(x => x.id === ci.form) || { title: 'Check-in', questions: [] };
    return { ...ci, title: f.title, client_name: user(ci.client).name, trainer: f.trainer, questions: f.questions, context: ctxFor(ci.client, ci.due) }; };
  const shopState = (uid, wk) => { const { db } = X(); db.shopping[uid] = db.shopping[uid] || {}; return db.shopping[uid][wk] = db.shopping[uid][wk] || { checked: [], extra: [] }; };

  Object.assign(api, {
    /* foods: hide other people's unapproved products */
    foods: q => R(() => { q = String(q || '').toLowerCase(); return X().db.foods.filter(visibleFood).filter(f => !q || f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q)).slice(0, 30); }),
    allFoods: () => R(() => X().db.foods.filter(visibleFood).sort((a, b) => a.name.localeCompare(b.name))),
    barcode: code => R(() => { code = String(code || '').replace(/\D/g, ''); if (code.length < 8) X().fail('Enter the 8 to 14 digit number under the barcode.');
      const f = X().db.foods.find(x => x.barcode === code && visibleFood(x)); return f ? { found: true, food: f } : { found: false, code }; }),
    addFood: d => R(() => { const { db, me, id, fail } = X(); if (!d.name) fail('Enter the product name.'); const kj = +d.kj; if (!(kj >= 0 && kj <= 4000)) fail('Enter kJ per 100 g from the label.');
      if (d.barcode && db.foods.some(f => f.barcode === d.barcode && f.source !== 'user')) fail('That barcode is already in the database.');
      const f = { id: id(), name: String(d.name).slice(0, 120), category: 'Packaged', kj, protein: +d.protein || 0, fat: +d.fat || 0, carbs: +d.carbs || 0, serving_g: +d.serving_g || 100, serving_label: d.serving_label || (d.serving_g ? d.serving_g + ' g' : '100 g'), source: 'user', barcode: d.barcode || null, created_by: me, created: today() };
      db.foods.push(f); return f; }),

    /* meal planner */
    mealPlan: (uid, wk) => R(() => { const { db, user, me } = X(); uid = +uid || me; if (!canPlan(uid)) X().fail('You cannot see this plan.'); wk = TH.weekKey(wk || today());
      const days = Array.from({ length: 7 }, (_, i) => { const date = addDays(wk, i), items = db.mealplan.filter(m => m.user === uid && m.date === date).map(itemOut); return { date, items, totals: TH.foodTotals(items) }; });
      return { user_id: uid, name: user(uid).name, week_start: wk, days, target_kj: user(uid).kj_target || 8700, mine: uid === me }; }),
    addPlanItem: d => R(() => { const { db, id, fail, me } = X(); const uid = +d.user_id || me; if (!canPlan(uid)) fail('You cannot change this plan.');
      if (!d.date) fail('Pick a day.'); const it = { id: id(), user: uid, date: d.date, meal: ['breakfast', 'lunch', 'dinner', 'snacks'].includes(d.meal) ? d.meal : 'dinner', recipe_id: null, food_id: null, servings: null, grams: null, by: me, logged: false };
      if (+d.recipe_id) { if (!recipe(d.recipe_id)) fail('Recipe not found.'); it.recipe_id = +d.recipe_id; it.servings = Math.max(0.25, +d.servings || 1); }
      else if (+d.food_id) { if (!food(d.food_id)) fail('Food not found.'); const g = +d.grams; if (!(g > 0 && g < 5000)) fail('Enter grams.'); it.food_id = +d.food_id; it.grams = g; }
      else fail('Pick a recipe or a food.');
      db.mealplan.push(it); return itemOut(it); }),
    deletePlanItem: pid => R(() => { const { db } = X(); const it = db.mealplan.find(m => m.id === +pid); if (!it || !canPlan(it.user)) X().fail('Not found.'); db.mealplan = db.mealplan.filter(m => m !== it); return true; }),
    copyPlanWeek: (uid, wk) => R(() => { const { db, id, me } = X(); uid = +uid || me; if (!canPlan(uid)) X().fail('You cannot change this plan.'); const from = addDays(wk, -7);
      const src = db.mealplan.filter(m => m.user === uid && m.date >= from && m.date < wk); if (!src.length) X().fail('Last week has nothing planned.');
      for (const m of src) db.mealplan.push({ ...m, id: id(), date: addDays(m.date, 7), by: me, logged: false }); return src.length; }),
    logPlanItem: pid => R(() => { const { db, me, id, fail } = X(); const it = db.mealplan.find(m => m.id === +pid && m.user === me); if (!it) fail('Not found.'); if (it.date > today()) fail('You can log this on the day.'); if (it.logged) fail('Already logged.');
      const o = itemOut(it); db.foodlog.push({ id: id(), user: me, date: it.date, meal: it.meal, food_id: it.food_id, recipe_id: it.recipe_id, name: o.name, grams: it.grams, servings: it.servings, kj: o.kj, protein: o.protein, fat: o.fat, carbs: o.carbs }); it.logged = true; return true; }),

    /* shopping list */
    shopping: (wk) => R(() => { const { db, me } = X(); wk = TH.weekKey(wk || today()); const end = addDays(wk, 6), s = shopState(me, wk), need = {};
      const add = (fid, g) => { need[fid] = (need[fid] || 0) + g; };
      for (const m of db.mealplan.filter(x => x.user === me && x.date >= wk && x.date <= end)) {
        if (m.food_id) add(m.food_id, m.grams);
        else { const r = recipe(m.recipe_id); if (r) for (const i of r.ingredients) add(i.food_id, i.grams * (m.servings || 1) / Math.max(1, r.servings)); } }
      const aisles = {};
      for (const [fid, g] of Object.entries(need)) { const f = food(fid); if (!f) continue; const a = TH.AISLES[f.category] || 'Other'; (aisles[a] = aisles[a] || []).push({ key: 'f' + fid, name: f.name, amount: TH.shopAmount(g, f), checked: s.checked.includes('f' + fid) }); }
      return { week_start: wk, aisles: TH.AISLE_ORDER.filter(a => aisles[a]).map(a => ({ name: a, items: aisles[a].sort((x, y) => x.name.localeCompare(y.name)) })), extra: s.extra.map(e => ({ ...e, checked: s.checked.includes(e.key) })) }; }),
    shopToggle: (wk, key) => R(() => { const s = shopState(X().me, TH.weekKey(wk)); s.checked = s.checked.includes(key) ? s.checked.filter(k => k !== key) : [...s.checked, key]; return true; }),
    shopAdd: (wk, name) => R(() => { if (!String(name || '').trim()) X().fail('Type an item.'); const s = shopState(X().me, TH.weekKey(wk)); s.extra.push({ key: 'x' + X().id(), name: String(name).trim().slice(0, 80) }); return true; }),
    shopClear: wk => R(() => { const s = shopState(X().me, TH.weekKey(wk)); s.extra = s.extra.filter(e => !s.checked.includes(e.key)); s.checked = []; return true; }),

    /* habits */
    habits: uid => R(() => { const { db, me, canView, fail, user } = X(); uid = +uid || me; if (!canView(uid)) fail('You cannot see this person.');
      return { user_id: uid, name: user(uid).name, days: Array.from({ length: 7 }, (_, i) => addDays(today(), i - 6)), habits: db.habits.filter(h => h.user === uid && h.active).map(h => habitOut(h, uid)) }; }),
    addHabit: d => R(() => { const { db, me, id, fail, canView } = X(); const uid = +d.user_id || me; if (uid !== me && !canView(uid)) fail('You cannot add habits for this person.');
      const title = String(d.title || '').trim().slice(0, 80); if (!title) fail('Name the habit.'); if (db.habits.filter(h => h.user === uid && h.active).length >= 12) fail('Twelve habits is the limit. Archive one first.');
      const h = { id: id(), user: uid, title, by: me, created: today(), active: true }; db.habits.push(h); return habitOut(h, uid); }),
    toggleHabit: (hid, date) => R(() => { const { db, me, fail } = X(); const h = db.habits.find(x => x.id === +hid && x.user === me); if (!h) fail('Habit not found.'); date = date || today();
      if (date > today() || daysBetween(date, today()) > 6) fail('You can tick off the last 7 days only.');
      const i = db.habitlog.findIndex(l => l.habit === h.id && l.date === date); if (i >= 0) { db.habitlog.splice(i, 1); return false; } db.habitlog.push({ habit: h.id, user: me, date }); return true; }),
    archiveHabit: hid => R(() => { const { db, me, fail, clientsOf } = X(); const h = db.habits.find(x => x.id === +hid); if (!h || !(h.user === me || (clientsOf(me).includes(h.user)))) fail('You cannot change this habit.'); h.active = false; return true; }),

    /* check-ins */
    checkins: () => R(() => { const { db, me } = X(); const due = [];
      for (const f of formFor(me)) { const d = TH.dueDate(f.dow, f.created); if (d && !db.checkins.some(c => c.form === f.id && c.client === me && c.due === d)) due.push({ form_id: f.id, title: f.title, due: d, questions: f.questions }); }
      return { due, history: db.checkins.filter(c => c.client === me).sort((a, b) => a.due < b.due ? 1 : -1).map(ciOut) }; }),
    submitCheckin: (fid, answers) => R(() => { const { db, me, id, fail } = X(); const f = formFor(me).find(x => x.id === +fid); if (!f) fail('Check-in not found.'); const d = TH.dueDate(f.dow, f.created);
      if (db.checkins.some(c => c.form === f.id && c.client === me && c.due === d)) fail('Already sent for this week.');
      const a = f.questions.map((q, i) => String(answers[i] ?? '').slice(0, 2000)); f.questions.forEach((q, i) => { if (q.type !== 'text' && !a[i]) fail('Answer every question.'); });
      db.checkins.push({ id: id(), form: f.id, client: me, due: d, submitted: today(), answers: a, reply: '', reviewed: null }); return true; }),
    checkinInbox: () => R(() => { const { db, me, need, clientsOf } = X(); need('trainer'); const mine = db.checkinForms.filter(f => f.trainer === me).map(f => f.id), cl = clientsOf(me);
      const all = db.checkins.filter(c => mine.includes(c.form) && cl.includes(c.client)).sort((a, b) => a.submitted < b.submitted ? 1 : -1).map(ciOut);
      const missing = []; for (const f of db.checkinForms.filter(x => x.trainer === me && !x.deleted)) { const d = TH.dueDate(f.dow, f.created); if (!d) continue; for (const c of f.clients.filter(x => cl.includes(x))) if (!db.checkins.some(k => k.form === f.id && k.client === c && k.due === d)) missing.push({ client: c, client_name: X().user(c).name, title: f.title, due: d }); }
      return { waiting: all.filter(c => !c.reviewed), reviewed: all.filter(c => c.reviewed).slice(0, 30), missing }; }),
    clientCheckins: uid => R(() => { const { db, canView, fail } = X(); if (!canView(uid)) fail('You cannot see this person.'); return db.checkins.filter(c => c.client === +uid).sort((a, b) => a.due < b.due ? 1 : -1).slice(0, 6).map(ciOut); }),
    replyCheckin: (cid, reply) => R(() => { const { db, me, fail } = X(); const c = db.checkins.find(x => x.id === +cid); const f = c && db.checkinForms.find(x => x.id === c.form); if (!c || f.trainer !== me) fail('Check-in not found.');
      c.reply = String(reply || '').slice(0, 4000); c.reviewed = today(); return true; }),
    checkinForms: () => R(() => { const { db, me, need, user } = X(); need('trainer'); return db.checkinForms.filter(f => f.trainer === me && !f.deleted).map(f => ({ ...f, client_names: f.clients.map(c => user(c).name) })); }),
    saveCheckinForm: d => R(() => { const { db, me, need, fail, id, clientsOf } = X(); need('trainer'); if (!d.title) fail('Name the check-in.');
      const qs = (d.questions || []).filter(q => String(q.q || '').trim()).map(q => ({ q: String(q.q).trim().slice(0, 200), type: TH.QTYPES[q.type] ? q.type : 'text' })); if (!qs.length) fail('Add at least one question.');
      const dow = Math.min(7, Math.max(1, +d.dow || 7)), clients = (d.clients || []).map(Number).filter(c => clientsOf(me).includes(c));
      let f = d.id && db.checkinForms.find(x => x.id === +d.id && x.trainer === me); if (!f) { f = { id: id(), trainer: me, created: today() }; db.checkinForms.push(f); }
      Object.assign(f, { title: String(d.title).slice(0, 80), questions: qs, dow, clients }); return f; }),
    deleteCheckinForm: fid => R(() => { const { db, me } = X(); const f = db.checkinForms.find(x => x.id === +fid && x.trainer === me); if (!f) X().fail('Not found.'); f.deleted = true; return true; }),
  });

  /* moderation: community-submitted packaged foods */
  const modBase = api.moderation, ovBase = api.adminOverview, moderateBase = api.moderate;
  api.moderation = async () => { const m = await modBase(); m.foods = X().db.foods.filter(f => f.source === 'user').map(f => ({ ...f, author_name: X().user(f.created_by).name })); return m; };
  api.adminOverview = async () => { const o = await ovBase(); o.pending.foods = X().db.foods.filter(f => f.source === 'user').length; return o; };
  api.moderate = async (type, itemId, action) => {
    if (type === 'food') { const { db, save } = X(); const f = db.foods.find(x => x.id === +itemId); if (action === 'approve') f.source = 'community'; else db.foods = db.foods.filter(x => x !== f); save(); return true; }
    return moderateBase(type, itemId, action);
  };
  return api;
};

/* ---------- WordPress backend ---------- */
const baseRest = TH.RestAPI;
TH.RestAPI = function (cfg) {
  const api = baseRest(cfg);
  const call = async (method, path, body) => { const sep = cfg.root.includes('?') ? '&' : '?';
    const res = await fetch(cfg.root + path.replace('?', sep), { method, credentials: 'same-origin', headers: { 'X-WP-Nonce': cfg.nonce, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({})); if (!res.ok) throw new Error(data.message || 'Something went wrong.'); return data; };
  const G = p => call('GET', p), P = (p, b) => call('POST', p, b || {}), D = p => call('DELETE', p);
  Object.assign(api, {
    allFoods: () => G('/foods?search=&limit=1000'),
    barcode: code => G('/foods/barcode/' + encodeURIComponent(String(code || '').replace(/\D/g, '') || '0')),
    addFood: d => P('/foods', d),
    mealPlan: (uid, wk) => G(`/meal-plan?user_id=${uid || 0}&week=${wk || ''}`),
    addPlanItem: d => P('/meal-plan', d),
    deletePlanItem: id => D('/meal-plan/' + id),
    copyPlanWeek: async (uid, wk) => (await P('/meal-plan/copy', { user_id: uid, week: wk })).copied,
    logPlanItem: id => P(`/meal-plan/${id}/log`),
    shopping: wk => G('/shopping?week=' + (wk || '')),
    shopToggle: (wk, key) => P('/shopping/toggle', { week: wk, key }),
    shopAdd: (wk, name) => P('/shopping/items', { week: wk, name }),
    shopClear: wk => P('/shopping/clear', { week: wk }),
    habits: uid => G('/habits?user_id=' + (uid || 0)),
    addHabit: d => P('/habits', d),
    toggleHabit: async (id, date) => (await P(`/habits/${id}/toggle`, { date: date || '' })).done,
    archiveHabit: id => D('/habits/' + id),
    checkins: () => G('/checkins'),
    submitCheckin: (fid, answers) => P('/checkins', { form_id: fid, answers }),
    checkinInbox: () => G('/checkins/inbox'),
    clientCheckins: uid => G('/checkins/client/' + uid),
    replyCheckin: (id, reply) => P(`/checkins/${id}/reply`, { reply }),
    checkinForms: () => G('/checkin-forms'),
    saveCheckinForm: d => P('/checkin-forms', d),
    deleteCheckinForm: id => D('/checkin-forms/' + id),
  });
  return api;
};

/* ======================= UI ======================= */
const ui = () => TH.ui, A = () => TH.api;
const unitOf = me => me.energy_unit || 'kj';
const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snacks', 'Snacks']];
const dayName = d => fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' });
Object.assign(TH.NAV_MOD, { meals: 'meal_planner', habits: 'habits', checkins: 'checkins', tcheckins: 'checkins' });
Object.assign(TH.ui ? TH.ui.ICON : {}, {
  meals: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M8 13h3M8 17h6"/>',
  habit: '<path d="M4 12l5 5L20 6"/><path d="M4 19h16" stroke-opacity=".35"/>',
  checkin: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v2h6V3M9 11l2 2 4-4M9 17h6"/>',
});
const ins = (role, after, items) => { const n = TH.NAV[role], i = n.findIndex(x => x[0] === after); n.splice(i + 1, 0, ...items); };
ins('client', 'recipes', [['meals', 'Meals', 'meals'], ['habits', 'Habits', 'habit'], ['checkins', 'Check-ins', 'checkin']]);
ins('solo', 'recipes', [['meals', 'Meals', 'meals'], ['habits', 'Habits', 'habit']]);
ins('trainer', 'clients', [['tcheckins', 'Check-ins', 'checkin']]);
Object.assign(TH.SUBVIEWS, { cform: 'tcheckins', meals: 'clients' });

/* ---------- Meals: weekly plan + shopping list ---------- */
TH.VIEWS.meals = async () => {
  const { st } = ui(), me = st.me, u = unitOf(me), uid = st.p.uid || me.id, wk = st.tab.mwk || TH.weekKey(today());
  const tab = me.modules.shopping_list && uid === me.id ? (st.tab.mtab || 'plan') : 'plan';
  const back = uid !== me.id ? `<button class="btn s ghost" data-go="client" data-id="${uid}">← Back to client</button>` : '';
  const weekNav = `<div class="row"><button class="btn s" data-act="mwk" data-v="-7" aria-label="Previous week">←</button><b>${wk === TH.weekKey(today()) ? 'This week' : 'Week of ' + fmtDate(wk, { day: 'numeric', month: 'short' })}</b><button class="btn s" data-act="mwk" data-v="7" aria-label="Next week">→</button></div>`;
  const tabs = me.modules.shopping_list && uid === me.id ? `<div class="tabs">${[['plan', 'Meal plan'], ['shop', 'Shopping list']].map(([k, l]) => `<button class="tab${tab === k ? ' on' : ''}" data-tab="mtab" data-v="${k}">${l}</button>`).join('')}</div>` : '';
  if (tab === 'shop') return shopView(wk, weekNav, tabs);
  const [plan, foods, lib, mine] = await Promise.all([A().mealPlan(uid, wk), A().allFoods(), me.modules.recipes ? A().recipes('library') : [], me.modules.recipes ? A().recipes('mine') : []]);
  const recipes = [...new Map([...mine, ...lib].map(r => [r.id, r])).values()];
  const weekKj = plan.days.reduce((a, d) => a + d.totals.kj, 0), planned = plan.days.filter(d => d.items.length).length;
  const defDay = plan.days.find(d => d.date >= today())?.date || plan.days[0].date;
  return `${back}<div class="head"${back ? ' style="margin-top:8px"' : ''}><div><h1>${plan.mine ? 'Meals' : 'Meal plan for ' + esc(plan.name)}</h1><p>${plan.mine ? 'Plan your week from recipes and foods. Log a planned meal with one tap.' : 'Plan meals for your client. They see it in their app straight away.'}</p></div>${weekNav}</div>${tabs}
  <div class="stats">${ui().stat(planned + ' / 7', 'Days planned', '', true)}${ui().stat(TH.energy(planned ? weekKj / planned : 0, u), 'Average per planned day', 'Target ' + TH.energy(plan.target_kj, u))}${ui().stat(round(plan.days.reduce((a, d) => a + d.totals.protein, 0) / (planned || 1), 0) + ' g', 'Protein per day')}</div>
  <div class="g2"><div>${plan.days.map(d => { const pct = Math.round(d.totals.kj / plan.target_kj * 100);
    return `<div class="card"><div class="ch"><h3>${d.date === today() ? 'Today' : dayName(d.date)}</h3><span class="sm ${d.items.length ? (pct > 110 ? 'bad' : '') : 'mut'}">${d.items.length ? `${TH.energy(d.totals.kj, u)} · ${pct}% of target` : 'Nothing planned'}</span></div>
    ${d.items.length ? `<ul class="list">${MEALS.flatMap(([k, l]) => d.items.filter(i => i.meal === k).map(i => `<li><div><span class="mut sm">${l}</span><br><b>${esc(i.name)}</b> <span class="mut sm">${esc(i.amount)} · ${TH.energy(i.kj, u)} · P ${i.protein} g</span></div><div class="row">${plan.mine && d.date <= today() && d.date >= addDays(today(), -1) && me.modules.food_logging ? (i.logged ? '<span class="pill ok">Logged</span>' : `<button class="btn s" data-act="logplan" data-id="${i.id}">Log it</button>`) : ''}<button class="btn s ghost" data-act="delplan" data-id="${i.id}" aria-label="Remove">✕</button></div></li>`)).join('')}</ul>` : ''}</div>`; }).join('')}</div>
  <div><form class="card" data-form="addplan"><h3>Add to the plan</h3><input type="hidden" name="user_id" value="${uid}">
    <div class="g2" style="margin-top:8px"><label class="f">Day<select name="date">${plan.days.map(d => `<option value="${d.date}" ${d.date === (st.tab.mday || defDay) ? 'selected' : ''}>${d.date === today() ? 'Today' : dayName(d.date)}</option>`).join('')}</select></label>
    <label class="f">Meal<select name="meal">${MEALS.map(([k, l]) => `<option value="${k}" ${k === (st.tab.mmeal || 'dinner') ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    ${recipes.length ? `<label class="f">Recipe<select name="recipe_id"><option value="">Choose a recipe…</option>${recipes.map(r => `<option value="${r.id}">${esc(r.title)} · ${TH.energy(r.per.kj, u)} per serving</option>`).join('')}</select></label><div class="g2"><label class="f">Servings<input name="servings" type="number" min="0.25" step="0.25" value="1"></label><span></span></div><p class="mut sm" style="margin:2px 0 8px">or a single food</p>` : ''}
    <div class="g2"><label class="f">Food<select name="food_id"><option value="">Choose a food…</option>${foods.map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</select></label><label class="f">Grams<input name="grams" type="number" min="1" value="100"></label></div>
    <button class="btn p" style="margin-top:6px">Add</button></form>
    <div class="card"><h3>Repeat a week</h3><p class="mut sm">Copy last week's plan into this week, then tweak it.</p><button class="btn" data-act="copyweek">Copy last week</button></div>
    ${plan.mine && me.modules.shopping_list ? '<div class="card"><h3>Shopping list</h3><p class="mut sm">Built from this week\'s plan and grouped by aisle.</p><button class="btn" data-tab="mtab" data-v="shop">Open shopping list</button></div>' : ''}</div></div>`;
};
async function shopView(wk, weekNav, tabs) {
  const s = await A().shopping(wk), all = [...s.aisles.flatMap(a => a.items), ...s.extra], done = all.filter(i => i.checked).length;
  const row = i => `<li><label class="chk" style="flex:1;${i.checked ? 'text-decoration:line-through;opacity:.55' : ''}"><input type="checkbox" data-shop="${esc(i.key)}" ${i.checked ? 'checked' : ''}> <span><b>${esc(i.name)}</b>${i.amount ? ` <span class="mut sm">${esc(i.amount)}</span>` : ''}</span></label></li>`;
  return `<div class="head"><div><h1>Shopping list</h1><p>Everything in this week's meal plan, added up and grouped by aisle.</p></div>${weekNav}</div>${tabs}
  <div class="card"><div class="ch"><h3>${done} of ${all.length} ticked</h3>${done ? '<button class="btn s" data-act="shopclear">Clear ticked items</button>' : ''}</div><div style="height:8px;background:var(--soft);border-radius:5px;overflow:hidden"><div style="height:100%;width:${all.length ? done / all.length * 100 : 0}%;background:var(--teal)"></div></div></div>
  ${s.aisles.length || s.extra.length ? `<div class="g2"><div>${s.aisles.map(a => `<div class="card"><h3>${esc(a.name)}</h3><ul class="list">${a.items.map(row).join('')}</ul></div>`).join('')}</div>
  <div><div class="card"><h3>Extra items</h3>${s.extra.length ? `<ul class="list">${s.extra.map(row).join('')}</ul>` : '<p class="mut sm">Add anything that isn\'t in the plan.</p>'}<form data-form="shopadd" class="row" style="margin-top:8px"><input name="name" placeholder="e.g. Paper towel" style="flex:1"><button class="btn">Add</button></form></div></div></div>`
  : `<div class="empty">Nothing planned this week yet. Add meals in the Meal plan tab and the list fills itself.</div>`}`;
}
TH.ACTIONS.mwk = d => { const st = ui().st; st.tab.mwk = addDays(st.tab.mwk || TH.weekKey(today()), +d.v); return ui().render(); };
TH.ACTIONS.delplan = async d => { await A().deletePlanItem(+d.id); ui().toast('Removed'); return ui().render(); };
TH.ACTIONS.logplan = async d => { await A().logPlanItem(+d.id); ui().toast('Added to your food log'); return ui().render(); };
TH.ACTIONS.copyweek = async () => { const st = ui().st, n = await A().copyPlanWeek(st.p.uid || st.me.id, st.tab.mwk || TH.weekKey(today())); ui().toast(`Copied ${n} item${n === 1 ? '' : 's'} from last week`); return ui().render(); };
TH.ACTIONS.shopclear = async () => { await A().shopClear(ui().st.tab.mwk || TH.weekKey(today())); ui().toast('Cleared'); return ui().render(); };
TH.ACTIONS.planfor = d => ui().go('meals', { uid: +d.id });
TH.FORMS.addplan = async fd => { const st = ui().st; st.tab.mday = fd.date; st.tab.mmeal = fd.meal; if (fd.recipe_id) delete fd.food_id; await A().addPlanItem(fd); ui().toast('Added to the plan'); return ui().render(); };
TH.FORMS.shopadd = async fd => { await A().shopAdd(ui().st.tab.mwk || TH.weekKey(today()), fd.name); return ui().render(); };
document.getElementById('app').addEventListener('change', async e => { const k = e.target.dataset && e.target.dataset.shop; if (!k) return; try { await A().shopToggle(ui().st.tab.mwk || TH.weekKey(today()), k); ui().render(); } catch (err) { ui().toast(err.message); } });

/* ---------- Barcode scanning (inside the Food page) ---------- */
const foodBase = TH.VIEWS.food;
TH.VIEWS.food = async () => {
  const html = await foodBase(), { st } = ui(), me = st.me;
  if (!me.modules.barcode) return html;
  const b = st.tab.scan, u = unitOf(me);
  let panel = `<div class="card" id="scan"><div class="ch"><h3>Scan a barcode</h3>${'BarcodeDetector' in window ? '<button class="btn s" data-act="camera">Use camera</button>' : ''}</div><video id="scanvid" playsinline muted style="display:none;width:100%;max-height:240px;border-radius:12px;background:#111;margin-bottom:8px"></video>
    <form data-form="barcode" class="row"><input name="code" inputmode="numeric" placeholder="Barcode number" value="${esc(b && b.code || '')}" style="flex:1"><button class="btn">Look up</button></form>
    <p class="mut sm" style="margin:8px 0 0">${api_demo() ? 'Demo codes to try: 9300000000011, 9300000000059, or any other number to add a new product.' : 'The phone app scans with the camera. Products we don\'t have are looked up in Open Food Facts.'}</p>`;
  if (b && b.result) {
    const r = b.result;
    if (r.found) { const f = r.food; panel += `<div style="margin-top:12px;padding:12px;border:1px solid var(--line);border-radius:12px"><b>${esc(f.name)}</b>${f.source === 'user' ? ' <span class="pill warn">Waiting for approval</span>' : f.source === 'openfoodfacts' ? ' <span class="pill">Open Food Facts</span>' : ''}<br><span class="mut sm">${TH.energy(f.kj, u)} per 100 g · P ${f.protein} · C ${f.carbs} · F ${f.fat} · ${esc(f.serving_label)} = ${f.serving_g} g</span>
      <form data-form="logfood" class="row" style="margin-top:8px"><input type="hidden" name="food_id" value="${f.id}"><input name="grams" type="number" min="1" value="${f.serving_g}" style="width:90px" aria-label="Grams"><span class="sm">g</span><select name="meal" style="width:auto">${MEALS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><button class="btn p s">Add</button></form></div>`; }
    else panel += `<form data-form="newfood" style="margin-top:12px;padding:12px;border:1px solid var(--line);border-radius:12px"><b>We don't have ${esc(r.code)} yet.</b><p class="mut sm" style="margin:4px 0 8px">Copy the numbers from the nutrition panel (per 100 g). You can use it straight away; an admin checks it before everyone else can.</p><input type="hidden" name="barcode" value="${esc(r.code)}">
      <label class="f">Product name<input name="name" required></label><div class="g2"><label class="f">Energy kJ / 100 g<input name="kj" type="number" step="1" required></label><label class="f">Protein g<input name="protein" type="number" step="0.1"></label><label class="f">Fat g<input name="fat" type="number" step="0.1"></label><label class="f">Carbs g<input name="carbs" type="number" step="0.1"></label><label class="f">Serving size g<input name="serving_g" type="number" step="1" value="100"></label><label class="f">Serving name<input name="serving_label" placeholder="e.g. 1 bar"></label></div><button class="btn p">Save product</button></form>`;
  }
  panel += '</div>';
  return html.includes('<!--foodside-->') ? html.replace('<!--foodside-->', panel) : html + panel;
};
const api_demo = () => !!(TH.api && TH.api.demo);
TH.FORMS.barcode = async fd => { const st = ui().st; st.tab.scan = { code: fd.code, result: await A().barcode(fd.code) }; await ui().render(); document.getElementById('scan')?.scrollIntoView({ block: 'center' }); };
TH.FORMS.newfood = async fd => { const f = await A().addFood(fd); ui().st.tab.scan = { code: fd.barcode, result: { found: true, food: f } }; ui().toast('Product saved'); await ui().render(); document.getElementById('scan')?.scrollIntoView({ block: 'center' }); };
TH.ACTIONS.camera = async () => {
  const v = document.getElementById('scanvid'); let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch (e) { return ui().toast('Camera not available here. Type the number instead.'); }
  v.style.display = 'block'; v.srcObject = stream; await v.play(); const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] }); const t0 = Date.now();
  const stop = () => { stream.getTracks().forEach(t => t.stop()); v.style.display = 'none'; };
  const tick = async () => { if (!document.body.contains(v)) return stop(); try { const c = await det.detect(v); if (c[0]) { stop(); return TH.FORMS.barcode({ code: c[0].rawValue }); } } catch (e) {} if (Date.now() - t0 > 20000) { stop(); return ui().toast('No barcode found. Type the number instead.'); } requestAnimationFrame(tick); };
  tick();
};
TH.MOD_TABS.push({ key: 'foods', label: 'Foods', count: m => (m.foods || []).length, render: m => (m.foods || []).length ? m.foods.map(f => `<div class="qitem"><div class="body"><h3>${esc(f.name)}</h3><p class="mut sm">Barcode ${esc(f.barcode || 'none')} · added by ${esc(f.author_name)}</p><p class="sm">Per 100 g: ${f.kj} kJ · protein ${f.protein} g · fat ${f.fat} g · carbs ${f.carbs} g · serving ${esc(f.serving_label)} (${f.serving_g} g)</p><p class="mut sm">Check the numbers look like a real nutrition panel. Energy over 3,800 kJ per 100 g is impossible.</p></div><div class="row"><button class="btn d s" data-mod="food" data-id="${f.id}" data-a="reject">Delete</button><button class="btn g s" data-mod="food" data-id="${f.id}" data-a="approve">Add for everyone</button></div></div>`).join('') : '<div class="empty">No foods waiting.</div>' });

/* ---------- Habits ---------- */
const habitTable = (h, mine) => `<div class="scroll"><table><thead><tr><th>Habit</th>${h.days.map(d => `<th class="n" style="width:48px">${fmtDate(d, { weekday: 'narrow' })}<br><span class="mut sm">${TH.parseDay(d).getDate()}</span></th>`).join('')}<th class="n">Streak</th><th class="n">30 days</th>${mine !== null ? '<th></th>' : ''}</tr></thead><tbody>
  ${h.habits.map(x => `<tr><td><b>${esc(x.title)}</b><br><span class="mut sm">${x.by_name === 'You' ? 'Your habit' : 'Set by ' + esc(x.by_name)} · best ${x.best} days</span></td>${x.week.map((on, i) => `<td class="n">${mine ? `<button class="tick${on ? ' on' : ''}" data-act="htick" data-id="${x.id}" data-d="${h.days[i]}" aria-label="${esc(x.title)} on ${fmtDate(h.days[i])}" aria-pressed="${on}">✓</button>` : `<span style="color:${on ? 'var(--teal)' : 'var(--line)'};font-size:18px">${on ? '●' : '○'}</span>`}</td>`).join('')}
  <td class="n"><b>${x.streak ? '🔥 ' + x.streak : '0'}</b></td><td class="n">${x.rate_30}%</td>${mine !== null ? `<td class="n"><button class="btn s ghost" data-act="harchive" data-id="${x.id}">Archive</button></td>` : ''}</tr>`).join('')}</tbody></table></div>`;
TH.VIEWS.habits = async () => {
  const { st } = ui(), h = await A().habits(), todo = h.habits.filter(x => !x.done_today).length;
  return `<div class="head"><div><h1>Habits</h1><p>Small daily actions that add up. Tick them off as you go${st.me.modules.points ? ` for +${TH.POINTS.habit} points each` : ''}.</p></div></div>
  ${h.habits.length ? `<div class="hero-w"><div><p style="margin:0 0 4px">Today</p><h2>${todo ? `${todo} habit${todo === 1 ? '' : 's'} to go` : 'All done today'}</h2><div class="row" style="margin-top:10px;flex-wrap:wrap">${h.habits.map(x => `<button class="btn ${x.done_today ? 'g' : ''}" data-act="htick" data-id="${x.id}" data-d="${today()}">${x.done_today ? '✓ ' : ''}${esc(x.title)}</button>`).join('')}</div></div></div>
  <div class="card"><h3>Last 7 days</h3>${habitTable(h, true)}<p class="mut sm" style="margin:8px 0 0">Forgot one? Tick any of the last 7 days.</p></div>` : '<div class="empty">No habits yet. Add one below, or your trainer can set some for you.</div>'}
  <form class="card" data-form="addhabit"><h3>Add a habit</h3><div class="row" style="margin-top:8px"><input name="title" placeholder="e.g. 10 minutes of stretching" style="flex:1" maxlength="80"><button class="btn p">Add habit</button></div></form>`;
};
TH.ACTIONS.htick = async d => { const on = await A().toggleHabit(+d.id, d.d); ui().toast(on ? (ui().st.me.modules.points ? `Nice. +${TH.POINTS.habit} points` : 'Ticked') : 'Unticked'); return ui().render(); };
TH.ACTIONS.harchive = async d => { if (!(await ui().dialog('Archive this habit?', 'It stops showing up. Your history stays.', 'Archive'))) return; await A().archiveHabit(+d.id); ui().toast('Archived'); return ui().render(); };
TH.FORMS.addhabit = async fd => { await A().addHabit({ title: fd.title, user_id: fd.user_id }); ui().toast('Habit added'); return ui().render(); };

/* ---------- Check-ins ---------- */
const answerHtml = (q, a) => q.type === 'scale' ? `<b>${esc(a)}</b><span class="mut"> / 10</span>` : esc(a) || '<span class="mut">No answer</span>';
const ctxHtml = c => `<div class="row sm" style="gap:14px;flex-wrap:wrap;margin:6px 0 10px">${[[c.workouts + ' workout' + (c.workouts === 1 ? '' : 's'), 'that week'], [c.weight_change == null ? 'No weigh-ins' : ui().signed(c.weight_change), 'weight change'], [c.avg_kj == null ? 'No food logged' : TH.energy(c.avg_kj, unitOf(ui().st.me)) + ' a day', 'average intake'], [c.habits_pct == null ? 'No habits' : c.habits_pct + '%', 'habits done']].map(([v, l]) => `<span><b>${v}</b> <span class="mut">${l}</span></span>`).join('')}</div>`;
const ciCard = (c, trainer) => `<div class="card"><div class="ch"><h3>${trainer ? esc(c.client_name) + ' · ' : ''}${esc(c.title)}</h3><span class="mut sm">Week ending ${fmtDate(c.due)}${c.submitted !== c.due ? ' · sent ' + fmtDate(c.submitted) : ''}</span></div>
  ${trainer ? ctxHtml(c.context) : ''}<table><tbody>${c.questions.map((q, i) => `<tr><td style="width:55%">${esc(q.q)}</td><td>${answerHtml(q, c.answers[i])}</td></tr>`).join('')}</tbody></table>
  ${c.reply ? `<div style="margin-top:10px;padding:10px 12px;background:var(--soft);border-radius:10px"><span class="mut sm">${trainer ? 'Your reply' : 'Coach reply'} · ${fmtDate(c.reviewed)}</span><p style="margin:4px 0 0;white-space:pre-line">${esc(c.reply)}</p></div>` : trainer ? `<form data-form="cireply" style="margin-top:10px"><input type="hidden" name="id" value="${c.id}"><textarea name="reply" rows="3" placeholder="Reply to ${esc(c.client_name.split(' ')[0])}…"></textarea><div class="row end" style="margin-top:8px"><button class="btn p">Send reply and mark reviewed</button></div></form>` : '<p class="mut sm" style="margin:10px 0 0">Waiting for your coach to reply.</p>'}</div>`;
TH.VIEWS.checkins = async () => {
  const c = await A().checkins();
  return `<div class="head"><div><h1>Check-ins</h1><p>A quick weekly update for your coach. Your workouts, weight and food are attached for them automatically.</p></div></div>
  ${c.due.map(f => `<form class="card" data-form="checkin" style="border:2px solid var(--hot)"><input type="hidden" name="form_id" value="${f.form_id}"><div class="ch"><h3>${esc(f.title)}</h3><span class="pill hot">Due ${f.due === today() ? 'today' : fmtDate(f.due)}</span></div>
    ${f.questions.map((q, i) => `<label class="f" style="margin-top:10px">${esc(q.q)}${q.type === 'scale' ? `<select name="a${i}" required><option value="">Choose 1 to 10…</option>${Array.from({ length: 10 }, (_, k) => `<option>${k + 1}</option>`).join('')}</select>` : q.type === 'yesno' ? `<select name="a${i}" required><option value="">Choose…</option><option>Yes</option><option>No</option></select>` : q.type === 'number' ? `<input name="a${i}" type="number" step="any" required>` : `<textarea name="a${i}" rows="2"></textarea>`}</label>`).join('')}
    <div class="row end" style="margin-top:12px"><button class="btn p">Send check-in</button></div></form>`).join('') || (ui().st.me.trainers.length ? '<div class="card"><span class="pill ok">All caught up</span> <span class="mut sm">Nothing due right now.</span></div>' : '<div class="empty">Check-ins come from your trainer. Join a trainer from Profile to start.</div>')}
  ${c.history.length ? `<h2 style="margin:18px 0 10px">Past check-ins</h2>${c.history.map(x => ciCard(x, false)).join('')}` : ''}`;
};
TH.FORMS.checkin = async (fd, f) => { const n = f.querySelectorAll('[name^="a"]').length, answers = Array.from({ length: n }, (_, i) => fd['a' + i] || ''); await A().submitCheckin(+fd.form_id, answers); ui().toast('Check-in sent to your coach'); return ui().render(); };
TH.VIEWS.tcheckins = async () => {
  const { st } = ui(), tab = st.tab.ctab || 'inbox';
  const [box, forms] = await Promise.all([A().checkinInbox(), A().checkinForms()]);
  const tabs = [['inbox', 'Waiting for reply', box.waiting.length], ['reviewed', 'Reviewed', null], ['forms', 'Forms', null]];
  let body;
  if (tab === 'inbox') body = (box.missing.length ? `<div class="card"><h3>Not sent yet</h3><ul class="list">${box.missing.map(m => `<li><span><b>${esc(m.client_name)}</b> <span class="mut sm">${esc(m.title)} · due ${fmtDate(m.due)}</span></span><span class="pill warn">Waiting</span></li>`).join('')}</ul></div>` : '') + (box.waiting.map(c => ciCard(c, true)).join('') || '<div class="empty">No check-ins waiting. Nice work.</div>');
  else if (tab === 'reviewed') body = box.reviewed.map(c => ciCard(c, true)).join('') || '<div class="empty">Nothing reviewed yet.</div>';
  else body = `<div class="row" style="margin-bottom:12px"><button class="btn p" data-act="newcform">New check-in form</button></div>${forms.map(f => `<div class="card"><div class="ch"><h3>${esc(f.title)}</h3><div class="row"><button class="btn s" data-act="editcform" data-id="${f.id}">Edit</button><button class="btn s ghost" data-act="delcform" data-id="${f.id}">Delete</button></div></div><p class="mut sm" style="margin:0">Due every ${TH.DOW[f.dow]} · ${f.questions.length} questions · ${f.client_names.length ? 'Sent to ' + f.client_names.map(esc).join(', ') : 'Not sent to anyone yet'}</p></div>`).join('') || '<div class="empty">No forms yet.</div>'}`;
  return `<div class="head"><div><h1>Check-ins</h1><p>Weekly forms your clients fill in. Their workouts, weight, food and habits for the week are attached so you can reply in one go.</p></div></div>
  <div class="tabs">${tabs.map(([k, l, n]) => `<button class="tab${tab === k ? ' on' : ''}" data-tab="ctab" data-v="${k}">${l}${n ? ` <span class="cnt">${n}</span>` : ''}</button>`).join('')}</div>${body}`;
};
TH.FORMS.cireply = async fd => { if (!fd.reply.trim()) return ui().toast('Write a reply first.'); await A().replyCheckin(+fd.id, fd.reply); ui().toast('Reply sent'); return ui().render(); };
TH.ACTIONS.newcform = () => { ui().st.cform = { id: 0, title: 'Weekly check-in', dow: 7, clients: [], questions: [{ q: 'How was your energy this week?', type: 'scale' }, { q: 'Biggest win this week', type: 'text' }] }; return ui().go('cform'); };
TH.ACTIONS.editcform = async d => { const f = (await A().checkinForms()).find(x => x.id === +d.id); ui().st.cform = JSON.parse(JSON.stringify(f)); return ui().go('cform'); };
TH.ACTIONS.delcform = async d => { if (!(await ui().dialog('Delete this form?', 'Clients stop getting it. Check-ins already sent are kept.', 'Delete', true))) return; await A().deleteCheckinForm(+d.id); ui().toast('Deleted'); return ui().render(); };
TH.VIEWS.cform = async () => {
  const { st, person } = ui(), f = st.cform, clients = await A().clients();
  return `<button class="btn s ghost" data-go="tcheckins">← Check-ins</button><div class="head" style="margin-top:8px"><h1>${f.id ? 'Edit check-in form' : 'New check-in form'}</h1></div>
  <form data-form="cform"><div class="card"><div class="g2"><label class="f">Name<input name="title" value="${esc(f.title)}" required></label><label class="f">Due every<select name="dow">${TH.DOW.slice(1).map((d, i) => `<option value="${i + 1}" ${f.dow === i + 1 ? 'selected' : ''}>${d}</option>`).join('')}</select></label></div></div>
  <div class="card"><h3>Questions</h3>${f.questions.map((q, i) => `<div class="row" data-q="${i}" style="margin-top:8px"><input name="q" value="${esc(q.q)}" placeholder="Question" style="flex:1 1 260px"><select name="type" style="width:auto">${Object.entries(TH.QTYPES).map(([k, l]) => `<option value="${k}" ${q.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select><button type="button" class="btn ghost s" data-act="delq" data-k="${i}" aria-label="Remove question">✕</button></div>`).join('')}<button type="button" class="btn" data-act="addq" style="margin-top:10px">+ Add question</button></div>
  <div class="card"><h3>Send to</h3><div style="display:grid;gap:8px;margin-top:8px">${clients.map(c => `<label class="chk"><input type="checkbox" name="c${c.id}" ${f.clients.includes(c.id) ? 'checked' : ''}> ${esc(c.name)}</label>`).join('') || '<span class="mut">Add clients first.</span>'}</div></div>
  <div class="row end"><button class="btn p">Save form</button></div></form>`;
};
const readCform = () => { const el = document.querySelector('[data-form="cform"]'), f = ui().st.cform; f.title = el.title.value; f.dow = +el.dow.value;
  f.questions = [...el.querySelectorAll('[data-q]')].map(x => ({ q: x.querySelector('[name=q]').value, type: x.querySelector('[name=type]').value }));
  f.clients = [...el.querySelectorAll('input[type=checkbox]')].filter(x => x.checked).map(x => +x.name.slice(1)); };
TH.ACTIONS.addq = () => { readCform(); ui().st.cform.questions.push({ q: '', type: 'text' }); return ui().render(); };
TH.ACTIONS.delq = d => { readCform(); ui().st.cform.questions.splice(+d.k, 1); return ui().render(); };
TH.FORMS.cform = async () => { readCform(); await A().saveCheckinForm(ui().st.cform); ui().toast('Form saved'); ui().st.tab.ctab = 'forms'; return ui().go('tcheckins'); };

/* ---------- Today page: due check-in + habits ---------- */
const todayBase = TH.VIEWS.today;
TH.VIEWS.today = async () => {
  const html = await todayBase(), me = ui().st.me; let add = '';
  if (me.modules.checkins && me.role === 'client') { const c = await A().checkins(); if (c.due.length) add += `<div class="card" style="border:2px solid var(--hot)"><div class="ch" style="margin:0"><div><span class="pill hot">Check-in due ${c.due[0].due === today() ? 'today' : fmtDate(c.due[0].due)}</span><h3 style="margin-top:6px">${esc(c.due[0].title)}</h3><p class="mut sm" style="margin:2px 0 0">Takes about 2 minutes. Your coach replies here.</p></div><button class="btn p" data-go="checkins">Fill it in</button></div></div>`; }
  if (me.modules.habits) { const h = await A().habits(); if (h.habits.length) add += `<div class="card"><div class="ch"><h3>Today's habits</h3><button class="btn s ghost" data-go="habits">All habits</button></div><div class="row" style="flex-wrap:wrap">${h.habits.map(x => `<button class="btn ${x.done_today ? 'g' : ''}" data-act="htick" data-id="${x.id}" data-d="${today()}">${x.done_today ? '✓ ' : ''}${esc(x.title)}${x.streak > 1 ? ` <span class="sm">🔥${x.streak}</span>` : ''}</button>`).join('')}</div></div>`; }
  const i = html.indexOf('</div></div>') + 12;
  return add ? html.slice(0, i) + add + html.slice(i) : html;
};

/* ---------- Trainer's client page: habits, check-ins, meal plan ---------- */
const clientBase = TH.VIEWS.client;
TH.VIEWS.client = async () => {
  let html = await clientBase(); const st = ui().st, p = await A().person(st.p.id), first = esc(p.name.split(' ')[0]);
  if (p.modules.meal_planner) html += `<div class="card"><div class="ch"><h3>Meal plan</h3><button class="btn s" data-act="planfor" data-id="${p.id}">Plan ${first}'s meals</button></div><p class="mut sm" style="margin:0">Build a week of meals from recipes and foods. It shows up in ${first}'s app with a shopping list.</p></div>`;
  if (p.modules.habits) { const h = await A().habits(p.id);
    html += `<div class="card"><div class="ch"><h3>Habits</h3><span class="mut sm">${h.habits.length ? Math.round(h.habits.reduce((a, x) => a + x.rate_30, 0) / h.habits.length) + '% done over 30 days' : ''}</span></div>${h.habits.length ? habitTable(h, false) : `<p class="mut">${first} has no habits yet.</p>`}
    <form data-form="addhabit" class="row" style="margin-top:10px"><input type="hidden" name="user_id" value="${p.id}"><input name="title" placeholder="Set a habit for ${first}, e.g. 8 hours sleep" style="flex:1" maxlength="80"><button class="btn">Add habit</button></form></div>`; }
  if (p.modules.checkins) { const cs = await A().clientCheckins(p.id); html += `<div class="card"><div class="ch"><h3>Check-ins</h3><button class="btn s ghost" data-go="tcheckins">All check-ins</button></div>${cs.length ? cs.slice(0, 2).map(c => ciCard(c, true)).join('').replace(/<div class="card">/g, '<div style="border-top:1px solid var(--line);padding-top:12px;margin-top:12px">') : `<p class="mut">No check-ins from ${first} yet. Add them to a form under Check-ins.</p>`}</div>`; }
  return html;
};
}
