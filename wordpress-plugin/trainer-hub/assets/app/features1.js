/* Batch 1 features: food logging (kJ/kcal), recipes + shared library,
   points/levels/streaks/badges, gym buddies, challenges, buddy challenges, leaderboards. */
{
const TH = window.TH, { esc, today, addDays, daysBetween, parseDay, fmtDate, round, money } = TH;

/* ---------- shared helpers ---------- */
TH.energy = (kj, unit) => unit === 'kcal' ? `${Math.round(kj / 4.184).toLocaleString('en-AU')} kcal` : `${Math.round(kj).toLocaleString('en-AU')} kJ`;
TH.weekKey = s => { const d = parseDay(s); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return TH.ymd(d); };
TH.periodRange = (period, from = today()) => {
  const d = parseDay(from);
  if (period === 'week') { const s = TH.weekKey(from); return [s, addDays(s, 6)]; }
  if (period === 'month') { const s = TH.ymd(new Date(d.getFullYear(), d.getMonth(), 1)); return [s, TH.ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0))]; }
  return [`${d.getFullYear()}-01-01`, `${d.getFullYear()}-12-31`];
};
TH.METRICS = { workouts: ['Most workouts', 'workouts'], volume: ['Most weight lifted', 'kg'], weight_loss_pct: ['Biggest weight loss', '%'], points: ['Most points', 'pts'] };
TH.LEVELS = ['Rookie', 'Regular', 'Grinder', 'Athlete', 'Beast', 'Elite', 'Legend', 'Icon'];
TH.levelFor = pts => { let n = 1; while (100 * n * (n + 1) <= pts) n++; return { level: n, name: TH.LEVELS[Math.min(n - 1, TH.LEVELS.length - 1)], floor: 100 * (n - 1) * n, next: 100 * n * (n + 1) }; };

/* Points come from what people actually do, so they can always be recalculated. */
TH.POINTS = { workout: 50, pb: 25, weighin: 10, food_day: 10, recipe: 30, buddy: 20, win: 100 };
TH.pointEvents = d => {
  const ev = [], best = {};
  for (const s of [...d.sessions].sort((a, b) => a.date < b.date ? -1 : 1)) {
    const day = s.date.slice(0, 10); ev.push({ date: day, pts: TH.POINTS.workout, why: 'Workout logged' });
    const top = {};
    for (const x of s.sets) top[x.exercise_id] = Math.max(top[x.exercise_id] || 0, TH.e1rm(x.kg, x.reps));
    for (const [k, v] of Object.entries(top)) { if (best[k] && v > best[k]) ev.push({ date: day, pts: TH.POINTS.pb, why: 'Personal best' }); best[k] = Math.max(best[k] || 0, v); }
  }
  for (const day of new Set(d.weighins.map(w => w.date))) ev.push({ date: day, pts: TH.POINTS.weighin, why: 'Weigh-in' });
  for (const day of new Set(d.foodDays)) ev.push({ date: day, pts: TH.POINTS.food_day, why: 'Food logged' });
  for (const r of d.recipes) ev.push({ date: r, pts: TH.POINTS.recipe, why: 'Recipe shared' });
  for (const b of d.buddies) ev.push({ date: b, pts: TH.POINTS.buddy, why: 'New gym buddy' });
  for (const w of d.wins) ev.push({ date: w, pts: TH.POINTS.win, why: 'Challenge won' });
  for (const h of TH.POINT_HOOKS || []) h(d, ev);
  return ev.sort((a, b) => a.date < b.date ? 1 : -1);
};
TH.BADGES = [
  ['first_workout', 'First workout', 'Log your first workout', s => [s.workouts, 1]],
  ['ten', '10 workouts', 'Log 10 workouts', s => [s.workouts, 10]],
  ['fifty', '50 workouts', 'Log 50 workouts', s => [s.workouts, 50]],
  ['hundred', '100 workouts', 'Log 100 workouts', s => [s.workouts, 100]],
  ['pb', 'Personal best', 'Beat a personal best', s => [s.pbs, 1]],
  ['pb10', 'PB machine', 'Beat 10 personal bests', s => [s.pbs, 10]],
  ['streak4', '4-week streak', 'Train 2+ times a week for 4 weeks', s => [s.best_week_streak, 4]],
  ['streak12', '12-week streak', 'Train 2+ times a week for 12 weeks', s => [s.best_week_streak, 12]],
  ['log7', 'Logged a week', 'Log food 7 days in a row', s => [s.best_day_streak, 7]],
  ['down5', '5 kg down', 'Lose 5 kg on your trend weight', s => [s.kg_lost, 5]],
  ['chef', 'Chef', 'Share a recipe that gets approved', s => [s.recipes, 1]],
  ['buddy', 'Buddy up', 'Add your first gym buddy', s => [s.buddies, 1]],
  ['winner', 'Champion', 'Win a challenge', s => [s.wins, 1]],
].map(([key, name, desc, fn]) => ({ key, name, desc, fn }));
TH.rewardSummary = d => {
  const ev = TH.pointEvents(d), points = ev.reduce((a, e) => a + e.pts, 0);
  const weeks = {}; for (const s of d.sessions) { const k = TH.weekKey(s.date.slice(0, 10)); weeks[k] = (weeks[k] || 0) + 1; }
  const wkStreak = from => { let n = 0, k = from; while ((weeks[k] || 0) >= 2) { n++; k = addDays(k, -7); } return n; };
  const thisWk = TH.weekKey(today());
  const week_streak = (weeks[thisWk] || 0) >= 2 ? wkStreak(thisWk) : wkStreak(addDays(thisWk, -7));
  let best_week_streak = 0; for (const k of Object.keys(weeks)) best_week_streak = Math.max(best_week_streak, wkStreak(k));
  const active = new Set([...d.foodDays]);
  const dayStreak = from => { let n = 0, k = from; while (active.has(k)) { n++; k = addDays(k, -1); } return n; };
  const day_streak = active.has(today()) ? dayStreak(today()) : dayStreak(addDays(today(), -1));
  let best_day_streak = 0; for (const k of active) if (!active.has(addDays(k, -1))) { let n = 0, x = k; while (active.has(x)) { n++; x = addDays(x, 1); } best_day_streak = Math.max(best_day_streak, n); }
  const stats = { workouts: d.sessions.length, pbs: ev.filter(e => e.why === 'Personal best').length, best_week_streak, best_day_streak, kg_lost: Math.max(0, d.kg_lost || 0), recipes: d.recipes.length, buddies: d.buddies.length, wins: d.wins.length, ...(d.extra_stats || {}) };
  const badges = TH.BADGES.map(b => { const [have = 0, need] = b.fn(stats); return { key: b.key, name: b.name, desc: b.desc, earned: have >= need, progress: Math.min(1, have / need), have: round(have, 1), need }; });
  return { points, ...TH.levelFor(points), week_streak, day_streak, stats, badges, recent: ev.slice(0, 12), events: ev };
};
TH.foodTotals = entries => entries.reduce((a, e) => ({ kj: a.kj + e.kj, protein: a.protein + e.protein, fat: a.fat + e.fat, carbs: a.carbs + e.carbs }), { kj: 0, protein: 0, fat: 0, carbs: 0 });
TH.recipeNutrition = (r, foodById) => {
  const t = { kj: 0, protein: 0, fat: 0, carbs: 0 };
  for (const i of r.ingredients) { const f = foodById(i.food_id); if (!f) continue; const k = i.grams / 100; t.kj += f.kj * k; t.protein += f.protein * k; t.fat += f.fat * k; t.carbs += f.carbs * k; }
  const n = Math.max(1, r.servings || 1);
  return { total: t, per: { kj: round(t.kj / n, 0), protein: round(t.protein / n, 1), fat: round(t.fat / n, 1), carbs: round(t.carbs / n, 1) } };
};

/* ---------- demo data ---------- */
// Sample nutrition values per 100 g (approximate). The live module imports the Australian Food Composition Database.
const FOODS = [
 ['Rolled oats', 'Grains', 1600, 12.5, 8.5, 59, 40, '½ cup'], ['Wholemeal bread', 'Grains', 1000, 10, 3, 40, 35, '1 slice'], ['White rice, cooked', 'Grains', 560, 2.7, 0.3, 30, 180, '1 cup'],
 ['Brown rice, cooked', 'Grains', 520, 2.6, 0.9, 26, 180, '1 cup'], ['Pasta, cooked', 'Grains', 600, 5, 0.9, 28, 180, '1 cup'], ['Wholemeal tortilla wrap', 'Grains', 1260, 9, 6, 48, 60, '1 wrap'],
 ['Milk, full cream', 'Dairy', 270, 3.4, 3.6, 4.8, 250, '1 cup'], ['Milk, skim', 'Dairy', 150, 3.6, 0.1, 5, 250, '1 cup'], ['Greek yoghurt, low fat', 'Dairy', 410, 9, 3.5, 4.5, 170, '1 tub'],
 ['Cheddar cheese', 'Dairy', 1700, 25, 33, 0.2, 21, '1 slice'], ['Egg', 'Protein', 560, 12.7, 9.5, 0.3, 50, '1 egg'], ['Chicken breast, cooked', 'Protein', 690, 31, 3.6, 0, 150, '1 breast'],
 ['Beef mince, lean, cooked', 'Protein', 900, 26, 13, 0, 100, '100 g'], ['Salmon, cooked', 'Protein', 850, 23, 12, 0, 120, '1 fillet'], ['Tuna in springwater', 'Protein', 450, 25, 1, 0, 95, '1 small tin'],
 ['Lamb leg, roasted', 'Protein', 830, 28, 10, 0, 100, '100 g'], ['Tofu, firm', 'Protein', 500, 13, 7, 1.5, 100, '100 g'], ['Whey protein powder', 'Protein', 1600, 75, 6, 8, 30, '1 scoop'],
 ['Lentils, cooked', 'Legumes', 470, 9, 0.4, 16, 150, '¾ cup'], ['Chickpeas, canned, drained', 'Legumes', 520, 7, 2.6, 15, 120, '½ can'], ['Black beans, canned', 'Legumes', 460, 7, 0.5, 14, 120, '½ can'],
 ['Banana', 'Fruit', 380, 1.2, 0.3, 20, 120, '1 medium'], ['Apple', 'Fruit', 220, 0.3, 0.2, 12, 150, '1 medium'], ['Blueberries', 'Fruit', 240, 0.7, 0.3, 12, 75, '½ cup'],
 ['Avocado', 'Fruit', 870, 2, 21, 0.5, 50, '¼ avocado'], ['Broccoli, cooked', 'Vegetables', 140, 3, 0.4, 2.5, 90, '1 cup'], ['Baby spinach', 'Vegetables', 100, 2.9, 0.4, 1, 30, '1 cup'],
 ['Carrot', 'Vegetables', 140, 0.8, 0.2, 6, 80, '1 medium'], ['Red capsicum', 'Vegetables', 120, 1, 0.3, 5, 120, '1 medium'], ['Tomato', 'Vegetables', 80, 0.9, 0.2, 3, 120, '1 medium'],
 ['Sweet potato, cooked', 'Vegetables', 330, 1.6, 0.1, 17, 150, '1 cup'], ['Potato, boiled', 'Vegetables', 290, 2, 0.1, 15, 150, '1 medium'], ['Onion', 'Vegetables', 150, 1.2, 0.1, 7, 80, '½ onion'],
 ['Mixed frozen vegetables', 'Vegetables', 250, 3, 0.5, 9, 150, '1 cup'], ['Peanut butter', 'Pantry', 2600, 25, 50, 12, 20, '1 tbsp'], ['Almonds', 'Pantry', 2500, 20, 54, 5, 30, 'small handful'],
 ['Olive oil', 'Pantry', 3700, 0, 100, 0, 10, '2 tsp'], ['Honey', 'Pantry', 1350, 0.4, 0, 82, 20, '1 tbsp'], ['Soy sauce', 'Pantry', 200, 7, 0, 5, 15, '1 tbsp'],
 ['Coconut milk, light', 'Pantry', 420, 1.2, 9, 3, 100, '100 ml'], ['Curry paste', 'Pantry', 700, 2, 12, 12, 30, '2 tbsp'],
].map(([name, cat, kj, protein, fat, carbs, serving, label], i) => ({ id: 500 + i, name, category: cat, kj, protein, fat, carbs, serving_g: serving, serving_label: label, source: 'sample' }));
const F = n => FOODS.find(f => f.name === n).id;

TH.SEED_HOOKS = TH.SEED_HOOKS || [];
TH.SEED_HOOKS.push((db, { ri }) => {
  db.foods = FOODS; db.foodlog = []; db.recipes = []; db.buddies = []; db.challenges = []; db.wins = [];
  db.profiles = { 3: { gym: 'Newstead Strength Co', public: true, show_pbs: true, leaderboards: true }, 4: { gym: 'Newstead Strength Co', public: true, show_pbs: true, leaderboards: true },
    5: { gym: 'Chermside Fitness Hub', public: true, show_pbs: false, leaderboards: true }, 6: { gym: 'Albion Iron Works', public: true, show_pbs: false, leaderboards: false },
    7: { gym: 'CBD Performance Gym', public: true, show_pbs: true, leaderboards: true }, 9: { gym: 'Burleigh Beach Training', public: true, show_pbs: true, leaderboards: true },
    12: { gym: '', public: true, show_pbs: false, leaderboards: true }, 13: { gym: 'CBD Performance Gym', public: true, show_pbs: true, leaderboards: true } };
  for (const u of db.users) u.kj_target = { 3: 6800, 4: 9200, 5: 7200, 6: 8600, 7: 10400, 9: 7000 }[u.id] || 8700;
  let rid = 700;
  const R = (author, title, servings, ingredients, method, status, created, extra = {}) => { const r = { id: rid++, author, title, servings, ingredients: ingredients.map(([n, g]) => ({ food_id: F(n), grams: g })), method, status, created, saves: [], ratings: {}, ...extra }; db.recipes.push(r); return r; };
  const oats = R(3, 'Protein overnight oats', 1, [['Rolled oats', 50], ['Milk, skim', 150], ['Greek yoghurt, low fat', 100], ['Whey protein powder', 15], ['Blueberries', 60]], 'Mix everything in a jar the night before. Top with berries in the morning.', 'published', addDays(today(), -40), { saves: [4, 5, 7], ratings: { 4: 5, 5: 4, 7: 5 } });
  const bowl = R(7, 'Chicken burrito bowl', 2, [['Chicken breast, cooked', 300], ['Brown rice, cooked', 300], ['Black beans, canned', 120], ['Tomato', 120], ['Avocado', 80], ['Red capsicum', 100]], 'Cook rice. Slice chicken. Build bowls with beans, salsa and avocado.', 'published', addDays(today(), -30), { saves: [3, 9], ratings: { 3: 5, 9: 4, 4: 4 } });
  const smoothie = R(2, 'Post-training banana smoothie', 1, [['Banana', 120], ['Milk, skim', 250], ['Whey protein powder', 30], ['Peanut butter', 15], ['Honey', 10]], 'Blend until smooth. Drink within an hour of training.', 'published', addDays(today(), -55), { saves: [3, 4, 6, 7], ratings: { 3: 5, 4: 5, 6: 4 } });
  R(4, 'Beef and veg stir-fry', 3, [['Beef mince, lean, cooked', 400], ['Mixed frozen vegetables', 450], ['White rice, cooked', 450], ['Soy sauce', 30], ['Olive oil', 10]], 'Brown the mince, add veg and soy, serve on rice.', 'published', addDays(today(), -20), { saves: [7], ratings: { 7: 4 } });
  R(5, 'Red lentil dahl', 4, [['Lentils, cooked', 600], ['Coconut milk, light', 200], ['Curry paste', 60], ['Onion', 160], ['Tomato', 240], ['Baby spinach', 60]], 'Soften onion, add paste, then lentils, tomato and coconut milk. Stir spinach through at the end.', 'published', addDays(today(), -12), { ratings: { 3: 5 } });
  R(6, 'Tuna pasta bake', 4, [['Pasta, cooked', 720], ['Tuna in springwater', 380], ['Cheddar cheese', 80], ['Broccoli, cooked', 270], ['Milk, skim', 250]], 'Mix pasta, tuna, broccoli and milk in a dish, top with cheese and bake 20 min at 200°C.', 'pending', addDays(today(), -1));
  R(3, 'Egg and spinach wrap', 1, [['Wholemeal tortilla wrap', 60], ['Egg', 100], ['Baby spinach', 30], ['Cheddar cheese', 21]], 'Scramble eggs with spinach, wrap with cheese.', 'private', addDays(today(), -8));
  // 21 days of food logs for a few members
  const plans = { 3: [[['Rolled oats', 50], ['Milk, skim', 200], ['Blueberries', 60]], [['Chicken breast, cooked', 120], ['Brown rice, cooked', 150], ['Broccoli, cooked', 90]], [['Salmon, cooked', 120], ['Sweet potato, cooked', 150], ['Baby spinach', 30]], [['Greek yoghurt, low fat', 170], ['Apple', 150]]],
    4: [[['Egg', 150], ['Wholemeal bread', 70], ['Avocado', 50]], [['Beef mince, lean, cooked', 150], ['White rice, cooked', 250], ['Mixed frozen vegetables', 150]], [['Chicken breast, cooked', 200], ['Potato, boiled', 250], ['Broccoli, cooked', 90]], [['Whey protein powder', 30], ['Banana', 120], ['Almonds', 30]]],
    7: [[['Rolled oats', 80], ['Milk, full cream', 250], ['Banana', 120], ['Peanut butter', 20]], [['Chicken breast, cooked', 150], ['Wholemeal tortilla wrap', 120], ['Avocado', 50], ['Tomato', 120]], [['Lamb leg, roasted', 180], ['Sweet potato, cooked', 250], ['Carrot', 80]], [['Whey protein powder', 30], ['Milk, full cream', 250], ['Almonds', 30]]] };
  const meals = ['breakfast', 'lunch', 'dinner', 'snacks'];
  let fid = 1;
  for (const [uid, menu] of Object.entries(plans)) for (let d = 21; d >= 0; d--) {
    if (ri(1, 10) === 1 && d > 0) continue;
    const date = addDays(today(), -d);
    menu.forEach((items, mi) => { if (d === 0 && mi > 1) return; for (const [n, g] of items) { const f = db.foods.find(x => x.name === n), grams = Math.round(g * (0.85 + ri(0, 30) / 100)), k = grams / 100;
      db.foodlog.push({ id: fid++, user: +uid, date, meal: meals[mi], food_id: f.id, recipe_id: null, name: f.name, grams, servings: null, kj: round(f.kj * k, 0), protein: round(f.protein * k, 1), fat: round(f.fat * k, 1), carbs: round(f.carbs * k, 1) }); } });
  }
  db.seq = Math.max(db.seq, 2000);
  // Gym buddies
  const B = (from, to, status, d) => db.buddies.push({ id: db.buddies.length + 1, from, to, status, created: addDays(today(), -d) });
  B(3, 7, 'accepted', 50); B(3, 9, 'accepted', 35); B(4, 7, 'accepted', 28); B(4, 3, 'accepted', 60); B(6, 3, 'pending', 1); B(13, 7, 'pending', 2);
  // Challenges
  const [ms, me] = TH.periodRange('month'), [ws, we] = TH.periodRange('week');
  const lastMonthEnd = addDays(ms, -1), [lms] = TH.periodRange('month', lastMonthEnd);
  const C = (o) => db.challenges.push({ id: 800 + db.challenges.length, created: addDays(today(), -5), invited: [], ...o });
  C({ kind: 'buddy', creator: 3, title: 'December workout race', metric: 'workouts', period: 'month', start: ms, end: me, members: [3, 7, 9], invited: [4] });
  C({ kind: 'buddy', creator: 7, title: 'Summer cut', metric: 'weight_loss_pct', period: 'month', start: ms, end: me, members: [7, 4] });
  C({ kind: 'buddy', creator: 4, title: 'Volume week', metric: 'volume', period: 'week', start: ws, end: we, members: [4, 3] });
  C({ kind: 'trainer', creator: 2, title: "Sam's 6-week volume challenge", metric: 'volume', period: 'custom', start: addDays(today(), -28), end: addDays(today(), 14), members: [3, 4], audience: 'clients' });
  C({ kind: 'admin', creator: 1, title: 'Trainer Hub: 12 workouts in December', metric: 'workouts', period: 'month', start: ms, end: me, members: [3, 4, 5, 7, 9], audience: 'everyone' });
  C({ kind: 'buddy', creator: 3, title: 'November workout race', metric: 'workouts', period: 'month', start: lms, end: lastMonthEnd, members: [3, 7, 9] });
});

/* ---------- demo backend ---------- */
const baseMock = TH.MockAPI;
TH.MockAPI = function () {
  const api = baseMock();
  const X = () => api._ctx();
  const food = id => X().db.foods.find(f => f.id === +id);
  const nutri = r => TH.recipeNutrition(r, food);
  const isBuddy = (a, b) => X().db.buddies.some(x => x.status === 'accepted' && ((x.from === a && x.to === b) || (x.from === b && x.to === a)));
  const buddiesOf = u => X().db.buddies.filter(x => x.status === 'accepted' && (x.from === u || x.to === u)).map(x => ({ id: x.from === u ? x.to : x.from, since: x.created }));
  const blocked = (a, b) => X().db.buddies.some(x => x.status === 'blocked' && ((x.from === a && x.to === b) || (x.from === b && x.to === a)));
  const profile = u => X().db.profiles[u] || (X().db.profiles[u] = { gym: '', public: true, show_pbs: true, leaderboards: true });
  const winsOf = u => { const { db } = X(); return db.challenges.filter(c => c.end < today() && c.members.length > 1).filter(c => (board(c)[0] || {}).id === u).map(c => c.end); };
  const rewardData = (u, upto) => { const { db } = X();
    const ws = TH.weightSummary(db.weighins.filter(w => w.user === u), null);
    return { sessions: db.sessions.filter(s => s.user === u && (!upto || s.date.slice(0, 10) <= upto)), weighins: db.weighins.filter(w => w.user === u), foodDays: [...new Set(db.foodlog.filter(f => f.user === u).map(f => f.date))],
      recipes: db.recipes.filter(r => r.author === u && r.status === 'published').map(r => r.created), buddies: buddiesOf(u).map(b => b.since), wins: upto === 'nowins' ? [] : winsOf(u), kg_lost: ws.start != null ? ws.start - ws.trend : 0, uid: u }; };
  const metricFor = (u, metric, start, end) => { const { db } = X();
    if (metric === 'workouts') return db.sessions.filter(s => s.user === u && s.date.slice(0, 10) >= start && s.date.slice(0, 10) <= end).length;
    if (metric === 'volume') return Math.round(db.sessions.filter(s => s.user === u && s.date.slice(0, 10) >= start && s.date.slice(0, 10) <= end).reduce((a, s) => a + s.sets.reduce((b, x) => b + x.kg * x.reps, 0), 0));
    if (metric === 'weight_loss_pct') { const ws = db.weighins.filter(w => w.user === u).sort((a, b) => a.date < b.date ? -1 : 1); const before = ws.filter(w => w.date <= start).pop() || ws.find(w => w.date >= start); const last = ws.filter(w => w.date <= end).pop(); return before && last ? round((before.kg - last.kg) / before.kg * 100, 1) : 0; }
    if (metric === 'points') return TH.pointEvents(rewardData(u, 'nowins')).filter(e => e.date >= start && e.date <= end).reduce((a, e) => a + e.pts, 0);
    return 0; };
  const board = c => c.members.map(u => ({ id: u, name: X().user(u).name, gym: profile(u).gym, value: metricFor(u, c.metric, c.start, c.end > today() ? today() : c.end) })).sort((a, b) => b.value - a.value).map((r, i) => ({ ...r, rank: i + 1 }));
  const chOut = c => { const { me, user } = X(); const b = board(c); return { ...c, creator_name: user(c.creator).name, joined: c.members.includes(me), invited_me: c.invited.includes(me), board: b, my_rank: (b.find(r => r.id === me) || {}).rank || null, status: c.end < today() ? 'finished' : c.start > today() ? 'upcoming' : 'live', days_left: Math.max(0, daysBetween(today(), c.end)) }; };
  const canSeeCh = c => { const { me, role, trainersOf } = X(); const r = role(); return r === 'admin' || c.creator === me || c.members.includes(me) || c.invited.includes(me) || (c.kind === 'admin') || (c.kind === 'gym') || (c.kind === 'trainer' && trainersOf(me).includes(c.creator)); };
  const recipeOut = r => { const { me, user } = X(); const n = nutri(r), rs = Object.values(r.ratings);
    return { ...r, author_name: user(r.author).name, per: n.per, total: n.total, rating: rs.length ? round(rs.reduce((a, b) => a + b, 0) / rs.length, 1) : null, ratings_count: rs.length, my_rating: r.ratings[me] || null, saved: r.saves.includes(me), save_count: r.saves.length, mine: r.author === me,
      ingredients: r.ingredients.map(i => { const f = food(i.food_id) || {}; return { ...i, name: f.name, kj: round((f.kj || 0) * i.grams / 100, 0) }; }) }; };
  const R = fn => X().run(fn);

  Object.assign(api, {
    /* food */
    foods: q => R(() => { q = String(q || '').toLowerCase(); return X().db.foods.filter(f => !q || f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q)).slice(0, 30); }),
    foodDay: date => R(() => { const { db, me, user } = X(); const entries = db.foodlog.filter(f => f.user === me && f.date === date); return { date, entries, totals: TH.foodTotals(entries), target_kj: user(me).kj_target || 8700, unit: user(me).energy }; }),
    logFood: d => R(() => { const { db, me, id } = X(); let row;
      if (d.recipe_id) { const r = db.recipes.find(x => x.id === +d.recipe_id); if (!r) X().fail('Recipe not found.'); const s = +d.servings || 1, p = nutri(r).per;
        row = { name: r.title, recipe_id: r.id, food_id: null, grams: null, servings: s, kj: round(p.kj * s, 0), protein: round(p.protein * s, 1), fat: round(p.fat * s, 1), carbs: round(p.carbs * s, 1) }; }
      else { const f = food(d.food_id); if (!f) X().fail('Pick a food.'); const g = +d.grams; if (!(g > 0 && g < 5000)) X().fail('Enter an amount in grams.'); const k = g / 100;
        row = { name: f.name, food_id: f.id, recipe_id: null, grams: g, servings: null, kj: round(f.kj * k, 0), protein: round(f.protein * k, 1), fat: round(f.fat * k, 1), carbs: round(f.carbs * k, 1) }; }
      db.foodlog.push({ id: id(), user: me, date: d.date || today(), meal: ['breakfast', 'lunch', 'dinner', 'snacks'].includes(d.meal) ? d.meal : 'snacks', ...row }); return true; }),
    deleteFood: fid => R(() => { const { db, me } = X(); db.foodlog = db.foodlog.filter(f => !(f.id === +fid && f.user === me)); return true; }),
    setKjTarget: kj => R(() => { const n = +kj; if (!(n >= 2000 && n <= 30000)) X().fail('Enter a daily target between 2,000 and 30,000 kJ.'); X().user(X().me).kj_target = Math.round(n); return true; }),
    intake: (uid, days = 28) => R(() => { const { db, canView, fail, user } = X(); if (!canView(uid)) fail('You cannot see this person.'); const out = [];
      for (let d = days - 1; d >= 0; d--) { const date = addDays(today(), -d), e = db.foodlog.filter(f => f.user === +uid && f.date === date); if (e.length) out.push({ date, ...TH.foodTotals(e) }); }
      return { days: out, target_kj: user(uid).kj_target || 8700 }; }),

    /* recipes */
    recipes: scope => R(() => { const { db, me } = X(); let list;
      if (scope === 'mine') list = db.recipes.filter(r => r.author === me && r.status !== 'deleted');
      else if (scope === 'saved') list = db.recipes.filter(r => r.saves.includes(me) && r.status === 'published');
      else list = db.recipes.filter(r => r.status === 'published');
      return list.map(recipeOut).sort((a, b) => (b.rating || 0) - (a.rating || 0)); }),
    recipe: rid => R(() => { const { db, me, role } = X(); const r = db.recipes.find(x => x.id === +rid); if (!r || (r.status !== 'published' && r.author !== me && role() !== 'admin')) X().fail('Recipe not found.'); return recipeOut(r); }),
    saveRecipe: d => R(() => { const { db, me, id, fail } = X(); if (!d.title) fail('Give the recipe a name.');
      const ings = (d.ingredients || []).filter(i => i.food_id && +i.grams > 0).map(i => ({ food_id: +i.food_id, grams: +i.grams })); if (!ings.length) fail('Add at least one ingredient.');
      let r = d.id && db.recipes.find(x => x.id === +d.id); if (r && r.author !== me) fail('You can only edit your own recipes.');
      if (!r) { r = { id: id(), author: me, status: 'private', created: today(), saves: [], ratings: {} }; db.recipes.push(r); }
      Object.assign(r, { title: d.title, servings: Math.max(1, +d.servings || 1), method: d.method || '', ingredients: ings });
      if (r.status === 'published') r.status = 'pending'; return recipeOut(r); }),
    shareRecipe: rid => R(() => { const { db, me } = X(); const r = db.recipes.find(x => x.id === +rid && x.author === me); if (!r) X().fail('Recipe not found.'); r.status = 'pending'; return true; }),
    deleteRecipe: rid => R(() => { const { db, me, role } = X(); const r = db.recipes.find(x => x.id === +rid); if (!r || (r.author !== me && role() !== 'admin')) X().fail('You cannot delete this recipe.'); r.status = 'deleted'; return true; }),
    toggleSaveRecipe: rid => R(() => { const { db, me } = X(); const r = db.recipes.find(x => x.id === +rid); r.saves = r.saves.includes(me) ? r.saves.filter(x => x !== me) : [...r.saves, me]; return r.saves.includes(me); }),
    rateRecipe: (rid, n) => R(() => { const { db, me } = X(); const r = db.recipes.find(x => x.id === +rid); if (r.author === me) X().fail("You can't rate your own recipe."); r.ratings[me] = Math.max(1, Math.min(5, +n)); return true; }),

    /* rewards */
    rewards: (uid) => R(() => { const { me, canView, fail } = X(); uid = uid || me; if (!canView(uid)) fail('You cannot see this person.'); return TH.rewardSummary(rewardData(+uid)); }),

    /* buddies */
    buddies: () => R(() => { const { db, me, user } = X(); const card = u => { const p = profile(u), rw = TH.rewardSummary(rewardData(u)); const wk = TH.weekKey(today());
        return { id: u, name: user(u).name, photo: (db.photos || {})[u] || null, gym: p.gym, level: rw.level, level_name: rw.name, week_workouts: db.sessions.filter(s => s.user === u && TH.weekKey(s.date.slice(0, 10)) === wk).length, last: db.sessions.filter(s => s.user === u).map(s => s.date).sort().pop() || null, pbs: p.show_pbs ? api._pbs(u) : null }; };
      return { profile: profile(me), buddies: buddiesOf(me).map(b => ({ ...card(b.id), since: b.since })),
        incoming: db.buddies.filter(x => x.to === me && x.status === 'pending').map(x => ({ request_id: x.id, ...card(x.from), sent: x.created })),
        outgoing: db.buddies.filter(x => x.from === me && x.status === 'pending').map(x => ({ request_id: x.id, id: x.to, name: user(x.to).name, gym: profile(x.to).gym })) }; }),
    _rewardData: u => rewardData(+u), _board: c => board(c), _nutri: r => nutri(r),
    _pbs: u => { const { db } = X(); const best = {}; for (const s of db.sessions.filter(x => x.user === u)) for (const x of s.sets) best[x.exercise_id] = Math.max(best[x.exercise_id] || 0, TH.e1rm(x.kg, x.reps)); return Object.entries(best).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => ({ name: X().exName(k), e1rm: v })); },
    findPeople: q => R(() => { const { db, me } = X(); q = String(q || '').toLowerCase().trim(); if (q.length < 2) return [];
      return db.users.filter(u => u.id !== me && ['client', 'solo', 'trainer'].includes(u.role) && u.status === 'active' && profile(u.id).public && !blocked(me, u.id) && (u.name.toLowerCase().includes(q) || profile(u.id).gym.toLowerCase().includes(q)))
        .slice(0, 20).map(u => { const rel = db.buddies.find(x => (x.from === me && x.to === u.id) || (x.from === u.id && x.to === me)); return { id: u.id, name: u.name, gym: profile(u.id).gym, relation: rel ? (rel.status === 'accepted' ? 'buddy' : rel.from === me ? 'sent' : 'incoming') : null }; }); }),
    buddyRequest: uid => R(() => { const { db, me, fail, user } = X(); uid = +uid; if (uid === me || !user(uid)) fail('Pick someone else.'); if (blocked(me, uid)) fail('You cannot add this person.');
      const ex = db.buddies.find(x => (x.from === me && x.to === uid) || (x.from === uid && x.to === me)); if (ex && ex.status !== 'declined') fail(ex.status === 'accepted' ? 'Already buddies.' : 'A request is already waiting.');
      if (ex) { ex.status = 'pending'; ex.from = me; ex.to = uid; } else db.buddies.push({ id: db.buddies.length + 1, from: me, to: uid, status: 'pending', created: today() }); return true; }),
    buddyRespond: (rid, accept) => R(() => { const { db, me } = X(); const x = db.buddies.find(b => b.id === +rid && b.to === me && b.status === 'pending'); if (!x) X().fail('Request not found.'); x.status = accept ? 'accepted' : 'declined'; x.created = today(); return true; }),
    removeBuddy: uid => R(() => { const { db, me } = X(); db.buddies = db.buddies.filter(x => !((x.from === me && x.to === +uid) || (x.from === +uid && x.to === me)) || x.status === 'blocked'); return true; }),
    blockUser: uid => R(() => { const { db, me } = X(); db.buddies = db.buddies.filter(x => !((x.from === me && x.to === +uid) || (x.from === +uid && x.to === me))); db.buddies.push({ id: db.buddies.length + 100, from: me, to: +uid, status: 'blocked', created: today() });
      db.challenges.forEach(c => { if (c.kind === 'buddy' && c.creator === me) c.invited = c.invited.filter(x => x !== +uid); }); return true; }),
    saveProfile: p => R(() => { const pr = profile(X().me); Object.assign(pr, { gym: String(p.gym || '').slice(0, 80), public: !!p.public, show_pbs: !!p.show_pbs, leaderboards: !!p.leaderboards }); return pr; }),

    /* challenges + leaderboards */
    challenges: () => R(() => X().db.challenges.filter(c => !c.deleted && canSeeCh(c)).map(chOut).sort((a, b) => (a.status === 'finished') - (b.status === 'finished') || (a.end < b.end ? -1 : 1))),
    challenge: cid => R(() => { const c = X().db.challenges.find(x => x.id === +cid); if (!c || !canSeeCh(c)) X().fail('Challenge not found.'); return chOut(c); }),
    createChallenge: d => R(() => { const { db, me, role, fail, id, clientsOf } = X(); const r = role();
      if (!d.title) fail('Give the challenge a name.'); if (!TH.METRICS[d.metric]) fail('Pick what to compete on.');
      let start, end; if (d.period === 'custom') { start = d.start; end = d.end; if (!start || !end || end < start) fail('Pick a start and end date.'); } else [start, end] = TH.periodRange(d.period || 'week');
      const kind = r === 'admin' ? 'admin' : r === 'trainer' ? 'trainer' : 'buddy';
      const allowed = kind === 'buddy' ? buddiesOf(me).map(b => b.id) : kind === 'trainer' ? clientsOf(me) : [];
      const invited = (d.invite || []).map(Number).filter(x => allowed.includes(x));
      if (kind === 'buddy' && !invited.length) fail('Invite at least one buddy.');
      const c = { id: id(), kind, creator: me, title: d.title, metric: d.metric, period: d.period || 'week', start, end, members: kind === 'buddy' ? [me] : [], invited, audience: kind === 'admin' ? 'everyone' : kind === 'trainer' ? 'clients' : 'buddies', created: today() };
      db.challenges.push(c); return chOut(c); }),
    joinChallenge: cid => R(() => { const { db, me } = X(); const c = db.challenges.find(x => x.id === +cid); if (!c || !canSeeCh(c)) X().fail('Challenge not found.'); if (!c.members.includes(me)) c.members.push(me); c.invited = c.invited.filter(x => x !== me); return true; }),
    leaveChallenge: cid => R(() => { const { db, me } = X(); const c = db.challenges.find(x => x.id === +cid); c.members = c.members.filter(x => x !== me); c.invited = c.invited.filter(x => x !== me); return true; }),
    deleteChallenge: cid => R(() => { const { db, me, role } = X(); const c = db.challenges.find(x => x.id === +cid); if (!c || (c.creator !== me && role() !== 'admin')) X().fail('You cannot delete this challenge.'); c.deleted = true; return true; }),
    leaderboard: (scope, metric, period) => R(() => { const { db, me } = X(); const [s, e] = TH.periodRange(period || 'month');
      let ids = db.users.filter(u => ['client', 'solo'].includes(u.role) && u.status === 'active' && profile(u.id).leaderboards).map(u => u.id);
      if (scope === 'buddies') ids = ids.filter(u => u === me || isBuddy(u, me));
      if (scope === 'gym') { const g = profile(me).gym; ids = ids.filter(u => g && profile(u).gym === g); }
      return ids.map(u => ({ id: u, name: X().user(u).name, gym: profile(u).gym, value: metricFor(u, metric || 'points', s, e > today() ? today() : e), me: u === me })).filter(r => r.value > 0 || r.me).sort((a, b) => b.value - a.value).map((r, i) => ({ ...r, rank: i + 1 })); }),
  });

  /* moderation hooks: recipes in the queue, recipe/challenge reports */
  const modBase = api.moderation, ovBase = api.adminOverview, moderateBase = api.moderate;
  api.moderation = async () => { const m = await modBase(); m.recipes = X().db.recipes.filter(r => r.status === 'pending').map(recipeOut); return m; };
  api.adminOverview = async () => { const o = await ovBase(); o.pending.recipes = X().db.recipes.filter(r => r.status === 'pending').length; return o; };
  api.moderate = async (type, itemId, action) => {
    const { db, save } = X();
    if (type === 'recipe') { const r = db.recipes.find(x => x.id === +itemId); r.status = action === 'approve' ? 'published' : 'private'; if (action !== 'approve') r.rejected = true; save(); return true; }
    if (type === 'report') { const rep = db.reports.find(x => x.id === +itemId); if (rep && action === 'remove' && rep.type === 'recipe') { const r = db.recipes.find(x => x.id === rep.target); if (r) r.status = 'private'; } }
    return moderateBase(type, itemId, action);
  };
  return api;
};
TH.REPORT_NAMES = Object.assign(TH.REPORT_NAMES || {}, { recipe: (db, id) => (db.recipes.find(r => r.id === id) || {}).title, challenge: (db, id) => (db.challenges.find(c => c.id === id) || {}).title });

/* ---------- WordPress backend ---------- */
const baseRest = TH.RestAPI;
TH.RestAPI = function (cfg) {
  const api = baseRest(cfg);
  const call = async (method, path, body) => { const sep = cfg.root.includes('?') ? '&' : '?';
    const res = await fetch(cfg.root + path.replace('?', sep), { method, credentials: 'same-origin', headers: { 'X-WP-Nonce': cfg.nonce, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({})); if (!res.ok) throw new Error(data.message || 'Something went wrong.'); return data; };
  const G = p => call('GET', p), P = (p, b) => call('POST', p, b || {}), U = (p, b) => call('PUT', p, b || {}), D = p => call('DELETE', p);
  Object.assign(api, {
    foods: q => G('/foods?search=' + encodeURIComponent(q || '')),
    foodDay: date => G('/food-log?date=' + date),
    logFood: d => P('/food-log', d),
    deleteFood: id => D('/food-log/' + id),
    setKjTarget: kj => call('PATCH', '/me', { kj_target: kj }),
    intake: (uid, days = 28) => G(`/food-log/intake?user_id=${uid}&days=${days}`),
    recipes: scope => G('/recipes?scope=' + (scope || 'library')),
    recipe: id => G('/recipes/' + id),
    saveRecipe: d => d.id ? U('/recipes/' + d.id, d) : P('/recipes', d),
    shareRecipe: id => P(`/recipes/${id}/share`),
    deleteRecipe: id => D('/recipes/' + id),
    toggleSaveRecipe: async id => (await P(`/recipes/${id}/save`)).saved,
    rateRecipe: (id, n) => P(`/recipes/${id}/rate`, { rating: n }),
    rewards: uid => G('/rewards' + (uid ? '?user_id=' + uid : '')),
    buddies: () => G('/buddies'),
    findPeople: q => G('/buddies/search?q=' + encodeURIComponent(q || '')),
    buddyRequest: uid => P('/buddies/request', { user_id: uid }),
    buddyRespond: (rid, accept) => P(`/buddies/requests/${rid}`, { accept: !!accept }),
    removeBuddy: uid => D('/buddies/' + uid),
    blockUser: uid => P('/buddies/block', { user_id: uid }),
    saveProfile: p => U('/buddies/profile', p),
    challenges: () => G('/challenges'),
    challenge: id => G('/challenges/' + id),
    createChallenge: d => P('/challenges', d),
    joinChallenge: id => P(`/challenges/${id}/join`),
    leaveChallenge: id => P(`/challenges/${id}/leave`),
    deleteChallenge: id => D('/challenges/' + id),
    leaderboard: (scope, metric, period) => G(`/leaderboard?scope=${scope}&metric=${metric}&period=${period}`),
  });
  return api;
};

/* ======================= UI ======================= */
const ui = () => TH.ui, A = () => TH.api;
const unitOf = me => me.energy_unit || 'kj';
const bar = (v, max, color = 'var(--hot)') => `<div style="height:8px;background:var(--soft);border-radius:5px;overflow:hidden"><div style="height:100%;width:${Math.min(100, max ? v / max * 100 : 0)}%;background:${color};border-radius:5px"></div></div>`;
const stars = n => n ? `<span title="${n} out of 5" style="color:#e8a400;white-space:nowrap">${'★'.repeat(Math.round(n))}${'☆'.repeat(5 - Math.round(n))}</span> <span class="mut sm">${n}</span>` : '<span class="mut sm">No ratings yet</span>';
const metricVal = (m, v) => m === 'volume' ? `${Number(v).toLocaleString('en-AU')} kg` : m === 'weight_loss_pct' ? `${v}%` : m === 'points' ? `${v} pts` : `${v}`;
const periodLabel = c => c.period === 'custom' ? `${fmtDate(c.start)} – ${fmtDate(c.end)}` : `${c.period === 'week' ? 'This week' : c.period === 'month' ? fmtDate(c.start, { month: 'long' }) : 'This year'}`;
const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snacks', 'Snacks']];

Object.assign(TH.NAV_MOD, { food: 'food_logging', recipes: 'recipes', challenges: ['challenges', 'buddy_challenges', 'leaderboards'], buddies: 'gym_buddies', rewards: 'points', achallenges: 'challenges', tchallenges: 'challenges', trecipes: 'recipes' });
const ins = (role, after, items) => { const n = TH.NAV[role], i = n.findIndex(x => x[0] === after); n.splice(i + 1, 0, ...items); };
const ICONS = { food: '<path d="M7 3v8a2 2 0 0 0 2 2v8M5 3v5M9 3v5M17 3c-2 2-2 6 0 8v10"/>', recipe: '<path d="M6 13h12l-1 8H7z"/><path d="M8 13a4 4 0 1 1 8 0"/><path d="M12 5V3"/>', trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6"/>', buddies: '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2.5 20c.7-3 3-5 5.5-5s4.8 2 5.5 5M10.5 20c.7-3 3-5 5.5-5s4.8 2 5.5 5"/>', star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>' };
Object.assign(TH.ui ? TH.ui.ICON : {}, ICONS);
ins('client', 'weight', [['food', 'Food', 'food'], ['recipes', 'Recipes', 'recipe'], ['challenges', 'Challenges', 'trophy'], ['buddies', 'Buddies', 'buddies'], ['rewards', 'Rewards', 'star']]);
ins('solo', 'weight', [['food', 'Food', 'food'], ['recipes', 'Recipes', 'recipe'], ['challenges', 'Challenges', 'trophy'], ['buddies', 'Buddies', 'buddies'], ['rewards', 'Rewards', 'star']]);
ins('trainer', 'library', [['trecipes', 'Recipes', 'recipe'], ['tchallenges', 'Challenges', 'trophy']]);
ins('admin', 'library', [['achallenges', 'Challenges', 'trophy']]);
Object.assign(TH.SUBVIEWS, { recipe: 'recipes', redit: 'recipes', challenge: 'challenges' });

/* Points chip in the top bar */
TH.topChip = async me => {
  if (!['client', 'solo'].includes(me.role) || !me.modules.points) return '';
  const r = await A().rewards();
  return `<button class="btn s ghost" data-go="rewards" title="Your level and points"><span class="pill hot">Lv ${r.level}</span> ${r.points.toLocaleString('en-AU')} pts${me.modules.streaks && r.week_streak ? ` · 🔥 ${r.week_streak} wk` : ''}</button>`;
};

/* ---------- Food ---------- */
TH.VIEWS.food = async () => {
  const { st, stat } = ui(), me = st.me, u = unitOf(me), date = st.tab.fdate || today();
  const [day, res] = await Promise.all([A().foodDay(date), st.tab.fq ? A().foods(st.tab.fq) : Promise.resolve(null)]);
  const t = day.totals, left = day.target_kj - t.kj, pk = t.protein * 17, fk = t.fat * 37, ck = t.carbs * 16, mk = pk + fk + ck || 1;
  const saved = me.modules.recipes && st.tab.ftab === 'recipes' ? [...await A().recipes('saved'), ...await A().recipes('mine')] : [];
  const mealOpt = def => MEALS.map(([k, l]) => `<option value="${k}" ${k === def ? 'selected' : ''}>${l}</option>`).join('');
  const hr = new Date().getHours(), defMeal = hr < 10 ? 'breakfast' : hr < 15 ? 'lunch' : hr < 20 ? 'dinner' : 'snacks';
  return `<div class="head"><div><h1>Food</h1><p>${u === 'kj' ? 'Kilojoules' : 'Calories'} and macros for the day. Switch units in Profile.</p></div><div class="row"><button class="btn s" data-act="fday" data-v="-1" aria-label="Previous day">←</button><b>${date === today() ? 'Today' : fmtDate(date, { weekday: 'short', day: 'numeric', month: 'short' })}</b><button class="btn s" data-act="fday" data-v="1" aria-label="Next day" ${date >= today() ? 'disabled' : ''}>→</button></div></div>
  <div class="stats">${stat(TH.energy(t.kj, u), 'Eaten', '', true)}${stat(TH.energy(Math.abs(left), u), left >= 0 ? 'Left today' : 'Over target', 'Target ' + TH.energy(day.target_kj, u))}${stat(round(t.protein, 0) + ' g', 'Protein', Math.round(pk / mk * 100) + '% of energy')}${stat(round(t.carbs, 0) + ' g', 'Carbs', Math.round(ck / mk * 100) + '% of energy')}${stat(round(t.fat, 0) + ' g', 'Fat', Math.round(fk / mk * 100) + '% of energy')}</div>
  <div class="card">${bar(t.kj, day.target_kj, left >= 0 ? 'var(--teal)' : 'var(--bad)')}<div class="row sm mut" style="margin-top:6px;justify-content:space-between"><span>${Math.round(t.kj / day.target_kj * 100)}% of daily target</span><form data-form="kjtarget" class="row"><label class="sm">Daily target (kJ)</label><input name="kj" type="number" value="${day.target_kj}" style="width:110px;min-height:34px"><button class="btn s">Set</button></form></div></div>
  <div class="g2"><div>${MEALS.map(([k, l]) => { const es = day.entries.filter(e => e.meal === k), mt = TH.foodTotals(es); return `<div class="card"><div class="ch"><h3>${l}</h3><span class="mut sm">${TH.energy(mt.kj, u)}</span></div>${es.length ? `<ul class="list">${es.map(e => `<li><div><b>${esc(e.name)}</b><br><span class="mut sm">${e.grams ? e.grams + ' g' : e.servings + ' serving' + (e.servings > 1 ? 's' : '')} · P ${e.protein} · C ${e.carbs} · F ${e.fat}</span></div><div class="row"><span class="sm">${TH.energy(e.kj, u)}</span><button class="btn s ghost" data-act="delfood" data-id="${e.id}" aria-label="Remove">✕</button></div></li>`).join('')}</ul>` : '<p class="mut sm" style="margin:0">Nothing logged.</p>'}</div>`; }).join('')}</div>
  <div><div class="card"><h3>Add food</h3><div class="tabs" style="margin-top:8px">${[['foods', 'Foods'], ...(me.modules.recipes ? [['recipes', 'My recipes']] : [])].map(([k, l]) => `<button class="tab${(st.tab.ftab || 'foods') === k ? ' on' : ''}" data-tab="ftab" data-v="${k}">${l}</button>`).join('')}</div>
  ${(st.tab.ftab || 'foods') === 'foods' ? `<form data-form="foodsearch" class="row"><input name="q" type="search" placeholder="Search e.g. oats, chicken, banana" value="${esc(st.tab.fq || '')}" style="flex:1"><button class="btn">Search</button></form>
  ${res ? (res.length ? `<ul class="list" style="margin-top:10px">${res.map(f => `<li><div style="flex:1 1 200px"><b>${esc(f.name)}</b><br><span class="mut sm">${TH.energy(f.kj, u)} per 100 g · ${esc(f.serving_label)} = ${f.serving_g} g</span></div><form data-form="logfood" class="row"><input type="hidden" name="food_id" value="${f.id}"><input name="grams" type="number" min="1" value="${f.serving_g}" style="width:80px" aria-label="Grams"><span class="sm">g</span><select name="meal" style="width:auto">${mealOpt(defMeal)}</select><button class="btn p s">Add</button></form></li>`).join('')}</ul>` : '<p class="mut">No foods match.</p>') : '<p class="mut sm" style="margin-top:10px">Try “oats”, “chicken” or “Dairy”.</p>'}
  <p class="mut sm" style="margin-top:10px">Demo uses sample values. The live app loads the Australian Food Composition Database${me.modules.barcode ? ' and barcode lookups' : ''}.</p>`
  : (saved.length ? `<ul class="list">${saved.map(r => `<li><div style="flex:1 1 200px"><b>${esc(r.title)}</b><br><span class="mut sm">${TH.energy(r.per.kj, u)} per serving · P ${r.per.protein} g</span></div><form data-form="logrecipe" class="row"><input type="hidden" name="recipe_id" value="${r.id}"><input name="servings" type="number" min="0.25" step="0.25" value="1" style="width:80px" aria-label="Servings"><select name="meal" style="width:auto">${mealOpt(defMeal)}</select><button class="btn p s">Add</button></form></li>`).join('')}</ul>` : '<p class="mut">Save recipes from the library, or create your own, to log them here.</p>')}</div><!--foodside--></div></div></div>`;
};
TH.ACTIONS.fday = d => { const st = ui().st, cur = st.tab.fdate || today(), n = addDays(cur, +d.v); st.tab.fdate = n > today() ? today() : n; return ui().render(); };
TH.ACTIONS.delfood = async d => { await A().deleteFood(+d.id); ui().toast('Removed'); return ui().render(); };
TH.FORMS.foodsearch = fd => { ui().st.tab.fq = fd.q; return ui().render(); };
TH.FORMS.logfood = async fd => { await A().logFood({ ...fd, date: ui().st.tab.fdate || today() }); ui().toast('Added'); return ui().render(); };
TH.FORMS.logrecipe = async fd => { await A().logFood({ ...fd, date: ui().st.tab.fdate || today() }); ui().toast('Added'); return ui().render(); };
TH.FORMS.kjtarget = async fd => { await A().setKjTarget(fd.kj); ui().toast('Daily target saved'); return ui().render(); };

/* Weight page: energy intake beside the trend */
const weightBase = TH.VIEWS.weight;
TH.VIEWS.weight = async () => {
  const html = await weightBase(), me = ui().st.me;
  if (!me.modules.food_logging) return html;
  return html + await intakeCard(me.id, unitOf(me));
};
async function intakeCard(uid, u) {
  const [it, w] = await Promise.all([A().intake(uid, 28), A().weighins(uid, '1m')]);
  if (!it.days.length) return '<div class="card"><h3>Energy intake</h3><p class="mut">No food logged in the last 4 weeks.</p></div>';
  const avg = it.days.reduce((a, d) => a + d.kj, 0) / it.days.length;
  const lines = [{ name: 'Daily intake', color: '#ff5a1f', dots: true, points: it.days.map(d => ({ x: d.date, y: Math.round(u === 'kcal' ? d.kj / 4.184 : d.kj) })) }, { name: 'Target', color: '#9aa1b2', thin: true, dash: true, points: [{ x: it.days[0].date, y: Math.round(u === 'kcal' ? it.target_kj / 4.184 : it.target_kj) }, { x: it.days[it.days.length - 1].date, y: Math.round(u === 'kcal' ? it.target_kj / 4.184 : it.target_kj) }] }];
  return `<div class="card"><div class="ch"><h3>Energy intake beside your trend</h3><span class="mut sm">Last 4 weeks</span></div><div class="stats">${ui().stat(TH.energy(avg, u), 'Average per day', `${it.days.length} days logged`, true)}${ui().stat(TH.energy(Math.abs(avg - it.target_kj), u), avg <= it.target_kj ? 'Under target on average' : 'Over target on average')}${ui().stat(ui().signed(w.rate), 'Weight trend per week')}</div>${ui().fig('intake' + uid, { label: 'Energy intake', unit: u === 'kcal' ? ' kcal' : ' kJ', lines }, 220)}</div>`;
}

/* Trainer's client page: nutrition + rewards */
const clientBase = TH.VIEWS.client;
TH.VIEWS.client = async () => {
  let html = await clientBase(); const st = ui().st, p = await A().person(st.p.id);
  if (p.modules.points) { const r = await A().rewards(p.id); html += `<div class="card"><div class="ch"><h3>Rewards</h3><span class="pill hot">Level ${r.level} · ${esc(r.name)}</span></div><p>${r.points.toLocaleString('en-AU')} points · ${r.week_streak}-week training streak · ${r.badges.filter(b => b.earned).length} of ${r.badges.length} badges</p></div>`; }
  if (p.modules.food_logging) html += await intakeCard(p.id, unitOf(st.me));
  return html;
};

/* ---------- Recipes ---------- */
const recipesView = async () => {
  const { st } = ui(), me = st.me, u = unitOf(me), tab = st.tab.rtab || (me.modules.recipe_library ? 'library' : 'mine');
  const list = await A().recipes(tab), q = (st.tab.rq || '').toLowerCase();
  const rows = list.filter(r => !q || r.title.toLowerCase().includes(q));
  const tabs = [...(me.modules.recipe_library ? [['library', 'Community library'], ['saved', 'Saved']] : []), ['mine', 'My recipes']];
  return `<div class="head"><div><h1>Recipes</h1><p>${me.modules.recipe_library ? 'Build recipes from real foods. Macros and kJ per serving are worked out for you. Share your best ones with the community.' : 'Build recipes from real foods. Macros and kJ per serving are worked out for you.'}</p></div><button class="btn p" data-act="newrecipe">New recipe</button></div>
  <div class="tabs">${tabs.map(([k, l]) => `<button class="tab${tab === k ? ' on' : ''}" data-tab="rtab" data-v="${k}">${l}</button>`).join('')}</div>
  <div class="row" style="margin-bottom:12px"><input id="rq" type="search" placeholder="Search recipes" value="${esc(st.tab.rq || '')}" style="max-width:260px"></div>
  ${rows.length ? `<div class="g3">${rows.map(r => `<div class="card" style="margin:0;cursor:pointer" data-go="recipe" data-id="${r.id}"><div class="ch" style="margin-bottom:6px"><h3>${esc(r.title)}</h3>${r.status !== 'published' ? `<span class="pill ${r.status === 'pending' ? 'warn' : ''}">${r.status === 'pending' ? 'Waiting for approval' : r.rejected ? 'Not approved' : 'Private'}</span>` : ''}</div><p class="mut sm" style="margin:0 0 8px">by ${esc(r.author_name)} · ${r.servings} serving${r.servings > 1 ? 's' : ''}</p><p class="num" style="font-size:24px;margin:0">${TH.energy(r.per.kj, u)}<span class="mut sm" style="font-family:Inter"> per serving</span></p><p class="sm" style="margin:4px 0 8px">P ${r.per.protein} g · C ${r.per.carbs} g · F ${r.per.fat} g</p>${r.status === 'published' ? `<div class="sm">${stars(r.rating)} · ${r.save_count} saves</div>` : ''}</div>`).join('')}</div>` : `<div class="empty">${tab === 'saved' ? 'Save recipes from the community library to find them here.' : tab === 'mine' ? 'You have not created any recipes yet.' : 'No recipes yet.'}</div>`}`;
};
TH.VIEWS.recipes = recipesView; TH.VIEWS.trecipes = recipesView;
TH.CHANGES.rq = () => {};
TH.VIEWS.recipe = async () => {
  const { st, seg } = ui(), me = st.me, u = unitOf(me), r = await A().recipe(st.p.id), pk = r.per.protein * 17, fk = r.per.fat * 37, ck = r.per.carbs * 16, mk = pk + fk + ck || 1;
  return `<button class="btn s ghost" data-go="${me.role === 'trainer' ? 'trecipes' : 'recipes'}">← Recipes</button><div class="head" style="margin-top:8px"><div><h1>${esc(r.title)}</h1><p>by ${esc(r.author_name)} · makes ${r.servings} serving${r.servings > 1 ? 's' : ''} ${r.status === 'published' ? '· ' + stars(r.rating) + ` (${r.ratings_count})` : ''}</p></div>
  <div class="row">${r.mine ? `<button class="btn" data-act="editrecipe" data-id="${r.id}">Edit</button>${r.status === 'private' && me.modules.recipe_library ? `<button class="btn p" data-act="sharerecipe" data-id="${r.id}">Share to library</button>` : ''}<button class="btn d" data-act="delrecipe" data-id="${r.id}">Delete</button>` : `${me.modules.recipe_library ? `<button class="btn ${r.saved ? 'g' : ''}" data-act="saverecipe" data-id="${r.id}">${r.saved ? '✓ Saved' : 'Save'}</button>` : ''}<button class="btn ghost s" data-report="recipe:${r.id}">Report</button>`}</div></div>
  ${r.mine && r.status === 'pending' ? '<div class="card"><span class="pill warn">Waiting for approval</span> <span class="mut sm">An admin checks shared recipes before they appear in the community library.</span></div>' : ''}
  <div class="stats">${ui().stat(TH.energy(r.per.kj, u), 'Per serving', '', true)}${ui().stat(r.per.protein + ' g', 'Protein', Math.round(pk / mk * 100) + '% of energy')}${ui().stat(r.per.carbs + ' g', 'Carbs', Math.round(ck / mk * 100) + '% of energy')}${ui().stat(r.per.fat + ' g', 'Fat', Math.round(fk / mk * 100) + '% of energy')}</div>
  <div class="g2"><div class="card"><h3>Ingredients</h3><table><tbody>${r.ingredients.map(i => `<tr><td>${esc(i.name)}</td><td class="n">${i.grams} g</td><td class="n mut">${TH.energy(i.kj, u)}</td></tr>`).join('')}<tr><td><b>Whole recipe</b></td><td></td><td class="n"><b>${TH.energy(r.total.kj, u)}</b></td></tr></tbody></table></div>
  <div><div class="card"><h3>Method</h3><p style="white-space:pre-line;margin:8px 0 0">${esc(r.method) || '<span class="mut">No method added.</span>'}</p></div>
  ${me.modules.food_logging && ['client', 'solo'].includes(me.role) ? `<form class="card" data-form="logrecipe"><h3>Log a serving</h3><input type="hidden" name="recipe_id" value="${r.id}"><div class="row" style="margin-top:8px"><input name="servings" type="number" min="0.25" step="0.25" value="1" style="width:90px" aria-label="Servings"><select name="meal" style="width:auto">${MEALS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><button class="btn p">Add to today</button></div></form>` : ''}
  ${!r.mine && r.status === 'published' ? `<div class="card"><h3>Your rating</h3><div style="margin-top:8px">${seg('rate', [1, 2, 3, 4, 5].map(n => [String(n), '★'.repeat(n)]), String(r.my_rating || ''))}</div></div>` : ''}</div></div>`;
};
document.getElementById('app').addEventListener('click', async e => { const b = e.target.closest('[data-seg="rate"]'); if (!b) return; e.stopPropagation(); try { await A().rateRecipe(ui().st.p.id, +b.dataset.v); ui().toast('Thanks for rating'); ui().render(); } catch (err) { ui().toast(err.message); } }, true);
TH.ACTIONS.saverecipe = async d => { const s = await A().toggleSaveRecipe(+d.id); ui().toast(s ? 'Saved' : 'Removed from saved'); return ui().render(); };
TH.ACTIONS.sharerecipe = async d => { await A().shareRecipe(+d.id); ui().toast('Sent for approval'); return ui().render(); };
TH.ACTIONS.delrecipe = async d => { if (!(await ui().dialog('Delete this recipe?', 'It is removed from your recipes and the library.', 'Delete', true))) return; await A().deleteRecipe(+d.id); ui().toast('Deleted'); return ui().go(ui().st.me.role === 'trainer' ? 'trecipes' : 'recipes'); };
TH.ACTIONS.newrecipe = async () => { ui().st.redit = { id: 0, title: '', servings: 2, method: '', ingredients: [{ food_id: '', grams: 100 }] }; return ui().go('redit'); };
TH.ACTIONS.editrecipe = async d => { const r = await A().recipe(+d.id); ui().st.redit = { id: r.id, title: r.title, servings: r.servings, method: r.method, ingredients: r.ingredients.map(i => ({ food_id: i.food_id, grams: i.grams })) }; return ui().go('redit'); };
TH.VIEWS.redit = async () => {
  const { st } = ui(), r = st.redit, foods = await A().foods(''), all = foods.length >= 30 ? [...foods, ...(await A().foods('a')), ...(await A().foods('e')), ...(await A().foods('o'))] : foods;
  const uniq = [...new Map(all.map(f => [f.id, f])).values()].sort((a, b) => a.name.localeCompare(b.name)); st.foodList = uniq;
  const u = unitOf(st.me), n = TH.recipeNutrition(r, id => uniq.find(f => f.id === +id));
  return `<button class="btn s ghost" data-go="${st.me.role === 'trainer' ? 'trecipes' : 'recipes'}">← Recipes</button><div class="head" style="margin-top:8px"><h1>${r.id ? 'Edit recipe' : 'New recipe'}</h1></div>
  <form data-form="recipe"><div class="card"><div class="g2"><label class="f">Name<input name="title" value="${esc(r.title)}" required></label><label class="f">Serves<input name="servings" type="number" min="1" max="50" value="${r.servings}"></label></div></div>
  <div class="card"><div class="ch"><h3>Ingredients</h3><span class="mut sm">${TH.energy(n.per.kj, u)} · P ${n.per.protein} g · C ${n.per.carbs} g · F ${n.per.fat} g per serving</span></div><div id="ings">${r.ingredients.map((i, k) => `<div class="row" data-ing="${k}" style="margin-bottom:8px"><select name="food_id" style="flex:1 1 220px">${'<option value="">Choose food…</option>' + uniq.map(f => `<option value="${f.id}" ${+i.food_id === f.id ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select><input name="grams" type="number" min="1" value="${i.grams}" style="width:90px" aria-label="Grams"><span class="sm">g</span><button type="button" class="btn ghost s" data-act="delING" data-k="${k}" aria-label="Remove">✕</button></div>`).join('')}</div>
  <div class="row"><button type="button" class="btn" data-act="addING">+ Add ingredient</button><button type="button" class="btn ghost" data-act="calcING">Recalculate</button></div></div>
  <div class="card"><label class="f">Method<textarea name="method" rows="5">${esc(r.method)}</textarea></label></div>
  <div class="row end"><button class="btn p">Save recipe</button></div></form>`;
};
const readRecipe = () => { const f = document.querySelector('[data-form="recipe"]'), r = ui().st.redit; r.title = f.title.value; r.servings = +f.servings.value || 1; r.method = f.method.value; r.ingredients = [...f.querySelectorAll('[data-ing]')].map(x => ({ food_id: x.querySelector('[name=food_id]').value, grams: +x.querySelector('[name=grams]').value })); };
TH.ACTIONS.addING = () => { readRecipe(); ui().st.redit.ingredients.push({ food_id: '', grams: 100 }); return ui().render(); };
TH.ACTIONS.delING = d => { readRecipe(); ui().st.redit.ingredients.splice(+d.k, 1); return ui().render(); };
TH.ACTIONS.calcING = () => { readRecipe(); return ui().render(); };
TH.FORMS.recipe = async () => { readRecipe(); const r = await A().saveRecipe(ui().st.redit); ui().toast('Recipe saved'); return ui().go('recipe', { id: r.id }); };

/* Admin moderation: recipes */
TH.MOD_TABS = TH.MOD_TABS || [];
TH.MOD_TABS.push({ key: 'recipes', label: 'Recipes', count: m => (m.recipes || []).length, render: m => (m.recipes || []).length ? m.recipes.map(r => `<div class="qitem"><div class="body"><h3>${esc(r.title)}</h3><p class="mut sm">by ${esc(r.author_name)} · serves ${r.servings} · ${TH.energy(r.per.kj, 'kj')} per serving · P ${r.per.protein} g</p><p class="sm">${r.ingredients.map(i => `${esc(i.name)} ${i.grams} g`).join(', ')}</p><p>${esc(r.method)}</p></div><div class="row"><button class="btn d s" data-mod="recipe" data-id="${r.id}" data-a="reject">Send back</button><button class="btn g s" data-mod="recipe" data-id="${r.id}" data-a="approve">Publish to library</button></div></div>`).join('') : '<div class="empty">No recipes waiting.</div>' });

/* ---------- Rewards ---------- */
TH.VIEWS.rewards = async () => {
  const { st, stat } = ui(), r = await A().rewards(), pct = (r.points - r.floor) / (r.next - r.floor);
  return `<div class="head"><div><h1>Rewards</h1><p>Earn points for training, logging and helping others. Points add up to levels.</p></div></div>
  <div class="hero-w"><div><p style="margin:0 0 4px">Level ${r.level}</p><h2>${esc(r.name)}</h2><p>${r.points.toLocaleString('en-AU')} points · ${(r.next - r.points).toLocaleString('en-AU')} to level ${r.level + 1}</p><div style="margin-top:10px;width:min(420px,70vw)">${bar(r.points - r.floor, r.next - r.floor)}</div></div><div class="num" style="font-size:64px;color:var(--hot)">${r.level}</div></div>
  ${st.me.modules.streaks ? `<div class="stats">${stat('🔥 ' + r.week_streak + ' wk', 'Training streak', '2+ workouts every week', true)}${stat(r.day_streak + ' days', 'Food logging streak')}${stat(r.stats.pbs, 'Personal bests')}${stat(r.badges.filter(b => b.earned).length + ' / ' + r.badges.length, 'Badges earned')}</div>
  <div class="card"><h3>Badges</h3><div class="g3" style="margin-top:10px">${r.badges.map(b => `<div style="display:flex;gap:12px;align-items:center;padding:10px;border:1px solid var(--line);border-radius:12px;${b.earned ? '' : 'opacity:.55'}"><span class="av" style="width:44px;height:44px;background:${b.earned ? 'var(--hot)' : 'var(--soft)'};color:${b.earned ? '#fff' : 'var(--mut)'};font-size:20px">${b.earned ? '★' : '☆'}</span><div style="flex:1"><b>${esc(b.name)}</b><br><span class="mut sm">${esc(b.desc)}</span>${b.earned ? '' : `<div style="margin-top:4px">${bar(b.progress, 1, 'var(--teal)')}<span class="mut sm">${b.have} / ${b.need}</span></div>`}</div></div>`).join('')}</div></div>` : ''}
  <div class="g2"><div class="card"><h3>How to earn points</h3><ul class="list">${[['Log a workout', TH.POINTS.workout], ['Beat a personal best', TH.POINTS.pb], ['Weigh in (once a day)', TH.POINTS.weighin], ['Log food for the day', TH.POINTS.food_day], ['Get a recipe into the library', TH.POINTS.recipe], ['Add a gym buddy', TH.POINTS.buddy], ['Win a challenge', TH.POINTS.win]].map(([l, p]) => `<li><span>${l}</span><b>+${p}</b></li>`).join('')}</ul></div>
  <div class="card"><h3>Recent points</h3><ul class="list">${r.recent.map(e => `<li><span>${esc(e.why)} <span class="mut sm">· ${fmtDate(e.date)}</span></span><b style="color:var(--good)">+${e.pts}</b></li>`).join('') || '<li class="mut">None yet</li>'}</ul></div></div>`;
};

/* ---------- Buddies ---------- */
TH.VIEWS.buddies = async () => {
  const { st, person } = ui(), b = await A().buddies(), res = st.tab.bq ? await A().findPeople(st.tab.bq) : null, p = b.profile;
  return `<div class="head"><div><h1>Gym buddies</h1><p>Add friends from any gym, see how their week is going and challenge them.</p></div></div>
  ${b.incoming.length ? `<div class="card"><h3>Buddy requests</h3><ul class="list">${b.incoming.map(x => `<li>${person(x, (x.gym || 'No home gym') + ' · level ' + x.level)}<div class="row"><button class="btn s" data-act="bresp" data-id="${x.request_id}" data-v="0">Decline</button><button class="btn g s" data-act="bresp" data-id="${x.request_id}" data-v="1">Accept</button></div></li>`).join('')}</ul></div>` : ''}
  <div class="card"><div class="ch"><h3>Your buddies</h3><span class="mut sm">${b.buddies.length}</span></div>${b.buddies.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Buddy</th><th>Level</th><th class="n">This week</th><th>Last workout</th><th>Top lifts</th><th></th></tr></thead><tbody>${b.buddies.map(x => `<tr><td>${person(x, x.gym || 'No home gym')}</td><td><span class="pill hot">Lv ${x.level}</span> ${esc(x.level_name)}</td><td class="n">${x.week_workouts} workout${x.week_workouts === 1 ? '' : 's'}</td><td>${esc(TH.ago(x.last))}</td><td class="sm">${x.pbs ? x.pbs.map(p => `${esc(p.name)} ${p.e1rm} kg`).join('<br>') : '<span class="mut">Hidden</span>'}</td><td class="n"><div class="row end"><button class="btn s" data-act="challengebuddy" data-id="${x.id}">Challenge</button><button class="btn s ghost" data-act="bremove" data-id="${x.id}">Remove</button><button class="btn s ghost" data-act="bblock" data-id="${x.id}">Block</button></div></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No buddies yet. Search for friends below.</div>'}</div>
  <div class="g2"><div class="card"><h3>Find buddies</h3><form data-form="bsearch" class="row" style="margin:8px 0"><input name="q" type="search" placeholder="Name or gym" value="${esc(st.tab.bq || '')}" style="flex:1"><button class="btn">Search</button></form>
  ${res ? (res.length ? `<ul class="list">${res.map(x => `<li>${person(x, x.gym || 'No home gym')}${x.relation === 'buddy' ? '<span class="pill ok">Buddies</span>' : x.relation === 'sent' ? '<span class="pill">Request sent</span>' : x.relation === 'incoming' ? '<span class="pill warn">Wants to be buddies</span>' : `<div class="row"><button class="btn p s" data-act="breq" data-id="${x.id}">Add buddy</button><button class="btn ghost s" data-report="user:${x.id}">Report</button></div>`}</li>`).join('')}</ul>` : '<p class="mut">Nobody found. Only public profiles show up.</p>') : '<p class="mut sm">Search by name, or by gym to find people who train where you do.</p>'}
  ${b.outgoing.length ? `<p class="sm mut" style="margin-top:12px">Waiting on: ${b.outgoing.map(x => esc(x.name)).join(', ')}</p>` : ''}</div>
  <form class="card" data-form="bprofile"><h3>Your profile</h3><label class="f" style="margin-top:8px">Home gym<input name="gym" value="${esc(p.gym)}" placeholder="e.g. Newstead Strength Co"></label><div style="display:grid;gap:8px;margin:12px 0"><label class="chk"><input type="checkbox" name="public" ${p.public ? 'checked' : ''}> Let people find me in search</label><label class="chk"><input type="checkbox" name="show_pbs" ${p.show_pbs ? 'checked' : ''}> Show my top lifts to buddies</label><label class="chk"><input type="checkbox" name="leaderboards" ${p.leaderboards ? 'checked' : ''}> Show me on leaderboards</label></div><button class="btn">Save profile</button></form></div>`;
};
TH.FORMS.bsearch = fd => { ui().st.tab.bq = fd.q; return ui().render(); };
TH.FORMS.bprofile = async fd => { await A().saveProfile({ gym: fd.gym, public: !!fd.public, show_pbs: !!fd.show_pbs, leaderboards: !!fd.leaderboards }); ui().toast('Profile saved'); return ui().render(); };
TH.ACTIONS.breq = async d => { await A().buddyRequest(+d.id); ui().toast('Request sent'); return ui().render(); };
TH.ACTIONS.bresp = async d => { await A().buddyRespond(+d.id, d.v === '1'); ui().toast(d.v === '1' ? 'You are now gym buddies' : 'Declined'); return ui().render(); };
TH.ACTIONS.bremove = async d => { if (!(await ui().dialog('Remove buddy?', 'You can add each other again later.', 'Remove', true))) return; await A().removeBuddy(+d.id); ui().toast('Removed'); return ui().render(); };
TH.ACTIONS.bblock = async d => { if (!(await ui().dialog('Block this person?', 'They are removed as a buddy and can no longer find you or send requests.', 'Block', true))) return; await A().blockUser(+d.id); ui().toast('Blocked'); return ui().render(); };
TH.ACTIONS.challengebuddy = d => { ui().st.tab.newch = { invite: [+d.id] }; return ui().go('challenges'); };

/* ---------- Challenges & leaderboards ---------- */
const chCard = (c, me) => `<div class="card" style="margin:0"><div class="ch" style="margin-bottom:6px"><h3 style="cursor:pointer" data-go="challenge" data-id="${c.id}">${esc(c.title)}</h3><span class="pill ${c.status === 'live' ? 'ok' : c.status === 'finished' ? '' : 'warn'}">${c.status === 'live' ? (c.days_left ? c.days_left + (c.days_left === 1 ? ' day' : ' days') + ' left' : 'Ends today') : c.status === 'finished' ? 'Finished' : 'Starts ' + fmtDate(c.start)}</span></div>
  <p class="mut sm" style="margin:0 0 10px">${esc(TH.METRICS[c.metric][0])} · ${esc(periodLabel(c))} · ${c.kind === 'buddy' ? 'Buddy challenge by ' + esc(c.creator_name) : c.kind === 'trainer' ? 'Set by your trainer ' + esc(c.creator_name) : 'Platform challenge'}</p>
  <ol class="list">${c.board.slice(0, 3).map(r => `<li style="padding:6px 0"><span>${r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : '🥉'} ${r.id === me ? '<b>You</b>' : esc(r.name)}</span><b>${metricVal(c.metric, r.value)}</b></li>`).join('') || '<li class="mut">Nobody yet</li>'}</ol>
  <div class="row" style="margin-top:8px">${c.joined ? `<span class="pill hot">You're #${c.my_rank} of ${c.board.length}</span><button class="btn s" data-go="challenge" data-id="${c.id}">Leaderboard</button>` : c.invited_me ? `<button class="btn g s" data-act="chjoin" data-id="${c.id}">Accept invite</button><button class="btn s" data-act="chleave" data-id="${c.id}">Decline</button>` : c.status !== 'finished' && ['client', 'solo'].includes(ui().st.me.role) ? `<button class="btn p s" data-act="chjoin" data-id="${c.id}">Join</button>` : `<button class="btn s" data-go="challenge" data-id="${c.id}">Leaderboard</button>`}</div></div>`;

TH.VIEWS.challenges = async () => {
  const { st, seg, person } = ui(), me = st.me, all = await A().challenges();
  const mine = all.filter(c => c.joined && c.status !== 'finished'), invites = all.filter(c => c.invited_me && !c.joined), open = all.filter(c => !c.joined && !c.invited_me && c.status !== 'finished' && c.kind !== 'buddy'), past = all.filter(c => c.joined && c.status === 'finished');
  const buddies = me.modules.gym_buddies ? (await A().buddies()).buddies : [];
  const pre = st.tab.newch || {};
  let lb = '';
  if (me.modules.leaderboards) {
    const scope = st.tab.lbs || 'all', metric = st.tab.lbm || (me.modules.points ? 'points' : 'workouts'), period = st.tab.lbp || 'month', rows = await A().leaderboard(scope, metric, period);
    const top = rows.slice(0, 10), mineRow = rows.find(r => r.me);
    lb = `<div class="card"><div class="ch"><h3>Leaderboard</h3><div class="row">${seg('lbs', [['all', 'Everyone'], ['gym', 'My gym'], ['buddies', 'Buddies']], scope)}${seg('lbm', [...(me.modules.points ? [['points', 'Points']] : []), ['workouts', 'Workouts'], ['volume', 'Volume']], metric)}${seg('lbp', [['week', 'Week'], ['month', 'Month'], ['year', 'Year']], period)}</div></div>
    ${top.length ? `<table><tbody>${top.map(r => `<tr${r.me ? ' style="background:var(--hotbg)"' : ''}><td style="width:40px" class="num">${r.rank}</td><td>${r.me ? '<b>You</b>' : esc(r.name)}<br><span class="mut sm">${esc(r.gym || '')}</span></td><td class="n"><b>${metricVal(metric, r.value)}</b></td></tr>`).join('')}${mineRow && mineRow.rank > 10 ? `<tr style="background:var(--hotbg)"><td class="num">${mineRow.rank}</td><td><b>You</b></td><td class="n"><b>${metricVal(metric, mineRow.value)}</b></td></tr>` : ''}</tbody></table>` : `<div class="empty">${scope === 'gym' ? 'Set your home gym in Buddies to see your gym board.' : 'Nobody on this board yet.'}</div>`}<p class="mut sm" style="margin:8px 0 0">Hide yourself from leaderboards in Buddies → Your profile.</p></div>`;
  }
  return `<div class="head"><div><h1>Challenges</h1><p>Compete with buddies at any gym, or join challenges from your trainer and the Trainer Hub team.</p></div></div>
  ${invites.length ? `<h2 style="margin:4px 0 10px">Invitations</h2><div class="g2" style="margin-bottom:16px">${invites.map(c => chCard(c, me.id)).join('')}</div>` : ''}
  <h2 style="margin:4px 0 10px">Your challenges</h2>${mine.length ? `<div class="g2" style="margin-bottom:16px">${mine.map(c => chCard(c, me.id)).join('')}</div>` : '<div class="empty" style="margin-bottom:16px">You are not in any challenges right now.</div>'}
  ${open.length ? `<h2 style="margin:4px 0 10px">Open to join</h2><div class="g2" style="margin-bottom:16px">${open.map(c => chCard(c, me.id)).join('')}</div>` : ''}
  <div class="g2"><div>${lb}</div>
  ${me.modules.buddy_challenges ? `<form class="card" data-form="newch"><h3>Challenge your buddies</h3>${buddies.length ? `<label class="f" style="margin-top:8px">Name<input name="title" required placeholder="e.g. January workout race"></label><div class="g2" style="margin-top:8px"><label class="f">Compete on<select name="metric">${Object.entries(TH.METRICS).filter(([k]) => k !== 'points' || me.modules.points).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></label><label class="f">How long<select name="period"><option value="week">This week</option><option value="month" selected>This month</option><option value="year">This year</option></select></label></div><p class="sm mut" style="margin:10px 0 4px">Invite</p><div class="checkgrid">${buddies.map(b => `<label class="chk"><input type="checkbox" name="invite" value="${b.id}" ${(pre.invite || []).includes(b.id) ? 'checked' : ''}> ${esc(b.name)}</label>`).join('')}</div><button class="btn p" style="margin-top:12px">Start challenge</button>` : '<p class="mut">Add gym buddies first, then challenge them here.</p><button type="button" class="btn" data-go="buddies">Find buddies</button>'}</form>` : ''}</div>
  ${past.length ? `<h2 style="margin:16px 0 10px">Finished</h2><div class="g2">${past.map(c => chCard(c, me.id)).join('')}</div>` : ''}`;
};
TH.VIEWS.challenge = async () => {
  const { st } = ui(), c = await A().challenge(st.p.id), max = Math.max(1, ...c.board.map(r => r.value)), me = st.me;
  const back = me.role === 'trainer' ? 'tchallenges' : me.role === 'admin' ? 'achallenges' : 'challenges';
  return `<button class="btn s ghost" data-go="${back}">← Challenges</button><div class="head" style="margin-top:8px"><div><h1>${esc(c.title)}</h1><p>${esc(TH.METRICS[c.metric][0])} · ${fmtDate(c.start)} – ${fmtDate(c.end)} · ${c.status === 'live' ? (c.days_left ? c.days_left + (c.days_left === 1 ? ' day' : ' days') + ' left' : 'ends today') : c.status}</p></div>
  <div class="row">${c.joined ? `<button class="btn" data-act="chleave" data-id="${c.id}">Leave</button>` : c.status !== 'finished' && ['client', 'solo'].includes(me.role) ? `<button class="btn p" data-act="chjoin" data-id="${c.id}">Join</button>` : ''}${c.creator === me.id || me.role === 'admin' ? `<button class="btn d" data-act="chdel" data-id="${c.id}">Delete</button>` : ''}${c.creator !== me.id && me.role !== 'admin' ? `<button class="btn ghost s" data-report="challenge:${c.id}">Report</button>` : ''}</div></div>
  <div class="card"><h3>Leaderboard</h3>${c.board.length ? `<table style="margin-top:8px"><tbody>${c.board.map(r => `<tr${r.id === me.id ? ' style="background:var(--hotbg)"' : ''}><td style="width:44px" class="num">${r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : r.rank}</td><td style="width:34%">${r.id === me.id ? '<b>You</b>' : esc(r.name)}<br><span class="mut sm">${esc(r.gym || '')}</span></td><td>${bar(r.value, max)}</td><td class="n" style="width:130px"><b>${metricVal(c.metric, r.value)}</b></td></tr>`).join('')}</tbody></table>` : '<div class="empty">Nobody has joined yet.</div>'}
  ${c.invited.length ? `<p class="mut sm">Invited, not joined yet: ${c.invited.length}</p>` : ''}<p class="mut sm">Counts workouts logged from any gym${c.metric === 'weight_loss_pct' ? ' and weigh-ins' : ''}${me.modules.wearables ? ', plus synced wearables' : ''}.</p></div>`;
};
TH.FORMS.newch = async (fd, f) => { const invite = [...f.querySelectorAll('[name=invite]:checked')].map(x => +x.value); await A().createChallenge({ ...fd, invite }); ui().st.tab.newch = null; ui().toast('Challenge started. Your buddies have been invited.'); return ui().render(); };
TH.ACTIONS.chjoin = async d => { await A().joinChallenge(+d.id); ui().toast("You're in"); return ui().render(); };
TH.ACTIONS.chleave = async d => { await A().leaveChallenge(+d.id); ui().toast('Left the challenge'); return ui().render(); };
TH.ACTIONS.chdel = async d => { if (!(await ui().dialog('Delete this challenge?', 'Everyone in it loses the leaderboard.', 'Delete', true))) return; await A().deleteChallenge(+d.id); ui().toast('Deleted'); return ui().go(ui().st.me.role === 'trainer' ? 'tchallenges' : ui().st.me.role === 'admin' ? 'achallenges' : 'challenges'); };

/* Trainer and admin run challenges for clients or everyone */
const runView = async () => {
  const { st } = ui(), me = st.me, all = (await A().challenges()).filter(c => me.role === 'admin' || c.creator === me.id);
  const clients = me.role === 'trainer' ? await A().clients() : [];
  return `<div class="head"><div><h1>Challenges</h1><p>${me.role === 'admin' ? 'Run challenges open to every member, and see every challenge on the platform.' : 'Run challenges for your clients. They see them in their app and can join in one tap.'}</p></div></div>
  <form class="card" data-form="runch"><h3>New challenge</h3><div class="g3" style="margin-top:8px"><label class="f">Name<input name="title" required placeholder="${me.role === 'admin' ? 'e.g. February step-up' : 'e.g. 6-week strength block'}"></label><label class="f">Compete on<select name="metric">${Object.entries(TH.METRICS).filter(([k]) => k !== 'points' || me.modules.points).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></label><label class="f">How long<select name="period" id="chperiod"><option value="week">This week</option><option value="month" selected>This month</option><option value="custom">Custom dates</option></select></label><label class="f">Start<input type="date" name="start" value="${today()}"></label><label class="f">End<input type="date" name="end" value="${addDays(today(), 42)}"></label></div>
  ${me.role === 'trainer' ? `<p class="sm mut" style="margin:10px 0 4px">Invite clients (they can also join themselves)</p><div class="checkgrid">${clients.map(c => `<label class="chk"><input type="checkbox" name="invite" value="${c.id}" checked> ${esc(c.name)}</label>`).join('')}</div>` : ''}<p class="mut sm">Start and end only apply to custom dates.</p><button class="btn p" style="margin-top:8px">Create challenge</button></form>
  ${all.length ? `<div class="scroll card"><table class="stack"><thead><tr><th>Challenge</th><th>Type</th><th>Dates</th><th class="n">People</th><th>Leader</th><th></th></tr></thead><tbody>${all.map(c => `<tr class="click" data-go="challenge" data-id="${c.id}"><td><b>${esc(c.title)}</b><br><span class="mut sm">${esc(TH.METRICS[c.metric][0])}</span></td><td>${c.kind === 'buddy' ? 'Buddy' : c.kind === 'trainer' ? 'Trainer' : 'Platform'}</td><td>${fmtDate(c.start)} – ${fmtDate(c.end)}</td><td class="n">${c.board.length}</td><td>${c.board[0] ? esc(c.board[0].name) + ' · ' + metricVal(c.metric, c.board[0].value) : '—'}</td><td><span class="pill ${c.status === 'live' ? 'ok' : ''}">${c.status}</span></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No challenges yet.</div>'}`;
};
TH.VIEWS.tchallenges = runView; TH.VIEWS.achallenges = runView;
TH.FORMS.runch = async (fd, f) => { const invite = [...f.querySelectorAll('[name=invite]:checked')].map(x => +x.value); await A().createChallenge({ ...fd, invite }); ui().toast('Challenge created'); return ui().render(); };
}
