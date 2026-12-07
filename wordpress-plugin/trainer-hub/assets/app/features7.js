/* Batch 7: personalised routine planner (goal, equipment, injuries) and the admin's free/premium switches for solo users. */
{
const TH = window.TH, { esc, today, addDays, fmtDate, money } = TH;
TH.MODULES.push({ key: 'planner', area: 'Training', name: 'AI planner', desc: 'Builds every workout fresh from the member\'s muscle recovery, logged strength, goal, equipment, injuries and feedback.', needs: [], any: false, def: true, core: false, built: true });
TH.modByKey.planner = TH.MODULES[TH.MODULES.length - 1];
const ui = () => TH.ui, A = () => TH.api;

/* ---------- planner rules (shared by the website and the app; the server only checks and saves the result) ---------- */
const P = TH.PLANNER = {
  goals: {
    strength: { label: 'Get stronger', sets: 4, reps: '5', rest: 150, tip: 'Add 2.5 kg once you get every rep on every set. Big lifts first, while you are fresh.' },
    muscle: { label: 'Build muscle', sets: 3, reps: '8-12', rest: 90, tip: 'When you reach 12 reps on every set, go up in weight and drop back to 8.' },
    fat_loss: { label: 'Lose fat', sets: 3, reps: '12-15', rest: 45, finisher: { sets: 6, reps: '20 s hard', rest: 40 }, tip: 'Short rests keep your heart rate up. Pair this with the food log for the biggest change.' },
    fitness: { label: 'General fitness', sets: 3, reps: '10', rest: 60, finisher: { sets: 5, reps: '30 s', rest: 30 }, tip: 'Aim to finish each session feeling like you had 2 reps left on every set.' },
    endurance: { label: 'Endurance', sets: 2, reps: '15-20', rest: 30, finisher: { sets: 1, reps: '15 min', rest: 0 }, tip: 'Keep a steady pace you could hold a conversation at during the finisher.' },
  },
  levels: { beginner: 'New to training', intermediate: 'Training 6+ months', advanced: 'Training 2+ years' },
  equipment: [['Bodyweight', 'Bodyweight'], ['Dumbbell', 'Dumbbells'], ['Barbell', 'Barbell and rack'], ['Machine', 'Machines'], ['Cable', 'Cable station'], ['Kettlebell', 'Kettlebell'], ['Sled', 'Sled']],
  limits: [['lower_back', 'Lower back'], ['knee', 'Knees'], ['shoulder', 'Shoulders'], ['wrist', 'Wrists or elbows'], ['hip', 'Hips'], ['ankle', 'Ankles or feet'], ['pregnant', 'Pregnant or recently gave birth'], ['blood_pressure', 'High blood pressure'], ['heart', 'Heart condition']],
  clearance: ['pregnant', 'blood_pressure', 'heart'],
  tips: {
    lower_back: 'Keep a neutral spine and skip anything that brings back pain. Heavy spinal loading is left out.',
    knee: 'Squat to a box or bench at a pain-free depth. Lunges and jumps are left out.',
    shoulder: 'Nothing goes overhead and no dips. Keep presses in a pain-free range.',
    wrist: 'Use neutral grips and dumbbells. Floor work like push-ups is swapped out.',
    hip: 'Deep squats and lunges are left out. Keep ranges pain-free.',
    ankle: 'Lunges, calf raises and jumping are left out.',
    pregnant: 'No lying on your back, heavy lifting or jumping. Stop if you feel dizzy, short of breath or have any pain.',
    blood_pressure: 'Lighter weights for more reps, longer rests. Breathe out as you lift and never hold your breath.',
    heart: 'Keep effort moderate: you should be able to talk. Stop straight away if you get chest pain, dizziness or unusual breathlessness.',
  },
  /* What each library exercise is, and which limits rule it out. Exercises not listed fall back to their muscle group. */
  tags: {
    'Barbell Back Squat': ['squat', 'lower_back knee hip heart blood_pressure'], 'Front Squat': ['squat', 'lower_back knee wrist hip heart blood_pressure'], 'Goblet Squat': ['squat', ''], 'Leg Press': ['squat', 'pregnant'],
    'Bulgarian Split Squat': ['lunge', 'knee hip ankle'], 'Walking Lunge': ['lunge', 'knee hip ankle pregnant'], 'Conventional Deadlift': ['hinge', 'lower_back pregnant heart blood_pressure'], 'Romanian Deadlift': ['hinge', 'lower_back'],
    'Lying Leg Curl': ['hamstring', 'pregnant'], 'Hip Thrust': ['glute', 'pregnant'], 'Standing Calf Raise': ['calves', 'ankle'], 'Barbell Bench Press': ['hpush', 'shoulder pregnant'],
    'Incline Dumbbell Press': ['hpush', ''], 'Push-up': ['hpush', 'wrist'], 'Cable Fly': ['chest_iso', 'shoulder'], 'Overhead Press': ['vpush', 'shoulder lower_back blood_pressure heart'],
    'Dumbbell Lateral Raise': ['shoulder_iso', ''], 'Face Pull': ['rear_delt', ''], 'Pull-up': ['vpull', 'shoulder'], 'Lat Pulldown': ['vpull', ''],
    'Barbell Row': ['hpull', 'lower_back'], 'Seated Cable Row': ['hpull', ''], 'Single-arm Dumbbell Row': ['hpull', ''], 'Barbell Curl': ['biceps', 'wrist'],
    'Hammer Curl': ['biceps', ''], 'Triceps Pushdown': ['triceps', ''], 'Dips': ['triceps', 'shoulder wrist'], 'Plank': ['core', ''],
    'Hanging Leg Raise': ['core', 'lower_back shoulder pregnant'], 'Cable Woodchop': ['core', ''], 'Kettlebell Swing': ['conditioning', 'lower_back pregnant heart'], 'Rowing Machine': ['conditioning', 'lower_back'],
    'Assault Bike': ['conditioning', ''], 'Burpee': ['conditioning', 'knee wrist ankle pregnant heart blood_pressure'], 'Sled Push': ['conditioning', 'pregnant heart'],
    'Glute Bridge': ['glute', 'pregnant'], 'Dumbbell Romanian Deadlift': ['hinge', 'lower_back'], 'Step-up': ['lunge', 'knee ankle'], 'Dead Bug': ['core', 'pregnant'], 'Side Plank': ['core', ''], 'Bird Dog': ['core', ''],
    'Dumbbell Shoulder Press': ['vpush', 'shoulder blood_pressure heart'], 'Dumbbell Bench Press': ['hpush', 'pregnant'], 'Landmine Press': ['vpush', 'lower_back'],
  },
  /* Commercial machine lines. Library exercises named "<brand line> <machine>" are matched to a brand; their type comes from the machine name. */
  brands: [['Hammer Strength', 'Hammer Strength', true], ['Life Fitness Insignia', 'Life Fitness', false], ['Technogym Selection 900', 'Technogym', false], ['Matrix Ultra', 'Matrix', false], ['Cybex Eagle NX', 'Cybex', false], ['Precor Resolute', 'Precor', false]],
  catalog: {
    'Hammer Strength': [['Iso-Lateral Bench Press', 'Chest'], ['Iso-Lateral Incline Press', 'Chest'], ['Iso-Lateral Shoulder Press', 'Shoulders'], ['Iso-Lateral Front Lat Pulldown', 'Back'], ['Iso-Lateral Row', 'Back'], ['Iso-Lateral Leg Press', 'Quads'], ['Iso-Lateral Leg Extension', 'Quads'], ['Iso-Lateral Kneeling Leg Curl', 'Hamstrings']],
    'Life Fitness Insignia': [['Chest Press', 'Chest'], ['Shoulder Press', 'Shoulders'], ['Lat Pulldown', 'Back'], ['Row', 'Back'], ['Leg Press', 'Quads'], ['Leg Extension', 'Quads'], ['Seated Leg Curl', 'Hamstrings'], ['Biceps Curl', 'Biceps'], ['Triceps Extension', 'Triceps']],
    'Technogym Selection 900': [['Chest Press', 'Chest'], ['Shoulder Press', 'Shoulders'], ['Lat Machine', 'Back'], ['Low Row', 'Back'], ['Leg Press', 'Quads'], ['Leg Extension', 'Quads'], ['Leg Curl', 'Hamstrings'], ['Pectoral', 'Chest']],
    'Matrix Ultra': [['Chest Press', 'Chest'], ['Shoulder Press', 'Shoulders'], ['Lat Pulldown', 'Back'], ['Seated Row', 'Back'], ['Leg Press', 'Quads'], ['Leg Extension', 'Quads'], ['Seated Leg Curl', 'Hamstrings']],
    'Cybex Eagle NX': [['Chest Press', 'Chest'], ['Overhead Press', 'Shoulders'], ['Pulldown', 'Back'], ['Row', 'Back'], ['Leg Press', 'Quads'], ['Leg Extension', 'Quads'], ['Seated Leg Curl', 'Hamstrings']],
    'Precor Resolute': [['Chest Press', 'Chest'], ['Shoulder Press', 'Shoulders'], ['Pulldown', 'Back'], ['Seated Row', 'Back'], ['Leg Extension', 'Quads'], ['Seated Leg Curl', 'Hamstrings']],
  },
  /* machine type from its name: [pattern, avoid, stack ratio, plate-loaded ratio per side] (ratios: share of body weight for about 10 reps) */
  machineTypes: [[/incline/i, 'hpush', 'shoulder', 0.35, 0.15], [/bench|chest press/i, 'hpush', 'shoulder', 0.45, 0.2], [/pectoral|fly/i, 'chest_iso', 'shoulder', 0.3, 0.12], [/shoulder press|overhead press/i, 'vpush', 'shoulder blood_pressure heart', 0.3, 0.12],
    [/pulldown|lat machine/i, 'vpull', '', 0.5, 0.25], [/row/i, 'hpull', '', 0.5, 0.25], [/leg press/i, 'squat', 'pregnant', 1.2, 0.5], [/leg extension/i, 'quad_iso', 'knee', 0.35, 0.15], [/leg curl/i, 'hamstring', 'pregnant', 0.3, 0.12],
    [/biceps|curl/i, 'biceps', '', 0.2, 0.1], [/triceps/i, 'triceps', '', 0.25, 0.12]],
  /* starting-weight ratios for the core library: [share of body weight for about 10 reps, unit] */
  ratios: { 'Barbell Back Squat': [0.6, 'bar'], 'Front Squat': [0.45, 'bar'], 'Goblet Squat': [0.2, 'db1'], 'Leg Press': [1.2, 'stack'], 'Bulgarian Split Squat': [0.1, 'db'], 'Walking Lunge': [0.1, 'db'], 'Step-up': [0.08, 'db'],
    'Conventional Deadlift': [0.8, 'bar'], 'Romanian Deadlift': [0.5, 'bar'], 'Dumbbell Romanian Deadlift': [0.2, 'db'], 'Lying Leg Curl': [0.3, 'stack'], 'Hip Thrust': [0.6, 'bar'], 'Standing Calf Raise': [0.6, 'stack'],
    'Barbell Bench Press': [0.5, 'bar'], 'Incline Dumbbell Press': [0.15, 'db'], 'Dumbbell Bench Press': [0.17, 'db'], 'Cable Fly': [0.08, 'cable'], 'Overhead Press': [0.3, 'bar'], 'Dumbbell Shoulder Press': [0.12, 'db'],
    'Dumbbell Lateral Raise': [0.05, 'db'], 'Face Pull': [0.2, 'cable'], 'Lat Pulldown': [0.5, 'stack'], 'Barbell Row': [0.4, 'bar'], 'Seated Cable Row': [0.5, 'stack'], 'Single-arm Dumbbell Row': [0.2, 'db'],
    'Barbell Curl': [0.2, 'bar'], 'Hammer Curl': [0.1, 'db'], 'Triceps Pushdown': [0.25, 'cable'], 'Cable Woodchop': [0.12, 'cable'], 'Landmine Press': [0.2, 'bar'], 'Kettlebell Swing': [0, 'kb'] },
  lower: ['squat', 'lunge', 'hinge', 'hamstring', 'glute', 'calves', 'quad_iso'],
  byMuscle: { Quads: 'squat', Hamstrings: 'hamstring', Glutes: 'glute', Chest: 'hpush', Back: 'hpull', Shoulders: 'shoulder_iso', Biceps: 'biceps', Triceps: 'triceps', Core: 'core', Calves: 'calves', 'Full body': 'conditioning' },
  days: {
    full: ['Full body', [['squat', 'lunge', 'quad_iso'], ['hpush'], ['hinge', 'glute', 'hamstring'], ['hpull', 'vpull'], ['vpush', 'shoulder_iso'], ['core'], ['lunge', 'glute', 'squat'], ['biceps', 'triceps']]],
    upper: ['Upper body', [['hpush'], ['hpull'], ['vpush', 'shoulder_iso'], ['vpull', 'hpull'], ['chest_iso', 'hpush'], ['biceps'], ['triceps'], ['rear_delt']]],
    lower: ['Lower body', [['squat'], ['hinge', 'hamstring', 'glute'], ['lunge', 'quad_iso', 'squat'], ['glute', 'hamstring'], ['hamstring', 'glute'], ['calves'], ['core'], ['core']]],
    push: ['Push', [['hpush'], ['vpush', 'shoulder_iso'], ['hpush', 'chest_iso'], ['shoulder_iso'], ['triceps'], ['chest_iso'], ['core']]],
    pull: ['Pull', [['vpull', 'hpull'], ['hpull'], ['hpull', 'vpull'], ['rear_delt'], ['biceps'], ['biceps'], ['core']]],
    legs: ['Legs', [['squat'], ['hinge', 'hamstring'], ['lunge', 'quad_iso', 'squat'], ['quad_iso'], ['glute'], ['hamstring'], ['calves'], ['core']]],
  },
  splits: { 2: ['full', 'full'], 3: ['full', 'full', 'full'], 4: ['upper', 'lower', 'upper', 'lower'], 5: ['upper', 'lower', 'push', 'pull', 'legs'], 6: ['push', 'pull', 'legs', 'push', 'pull', 'legs'] },
  perSession: { 30: 4, 45: 5, 60: 6, 75: 7 },
};
const brandOf = name => P.brands.find(([pre]) => String(name).startsWith(pre + ' '));
const tagOf = e => { const t = P.tags[e.name]; if (t) return { pattern: t[0], avoid: t[1] ? t[1].split(' ') : [], brand: null };
  const b = brandOf(e.name); if (b) { const m = P.machineTypes.find(([re]) => re.test(e.name.slice(b[0].length))); if (m) return { pattern: m[1], avoid: m[2] ? m[2].split(' ') : [], brand: b[1], plate: b[2], ratio: b[2] ? m[4] : m[3] }; return { pattern: P.byMuscle[e.muscle] || 'other', avoid: [], brand: b[1], plate: b[2], ratio: 0.25 }; }
  return { pattern: P.byMuscle[e.muscle] || 'other', avoid: [], brand: null }; };
P.pool = (exercises, inp) => { const brands = new Set(inp.brands || []), eq = new Set([...(inp.equipment || []), ...(brands.size ? ['Machine'] : [])]), lim = new Set(inp.limits || []);
  return exercises.filter(e => e.status !== 'pending' && eq.has(e.equipment)).map(e => ({ ...e, ...tagOf(e) })).filter(e => (!e.brand || brands.has(e.brand)) && !e.avoid.some(a => lim.has(a)))
    .sort((a, b) => (!!b.brand - !!a.brand)); }; // your gym's branded machines come first
P.candidates = (pool, patterns) => patterns.flatMap(pt => pool.filter(e => e.pattern === pt));

/* Loading: how a weight is counted and rounded for each kind of exercise. */
P.loadInfo = e => { const t = tagOf(e), r = P.ratios[e.name], kind = t.brand ? (t.plate ? 'plate' : 'stack') : r ? r[1] : null;
  return { kind, unit: t.brand ? (t.plate ? 'per side' : '') : kind === 'db' ? 'per hand' : '', step: { bar: 2.5, db: 2.5, db1: 2, stack: 5, plate: 5, cable: 2.5, kb: 4 }[kind] || 2.5, min: { bar: 20, db: 2, db1: 4, stack: 5, plate: 0, cable: 2.5, kb: 8 }[kind] ?? 0 }; };
P.round = (e, kg) => { const l = P.loadInfo(e); return Math.max(l.min, Math.round(kg / l.step) * l.step); };
/** First-time estimate (no history): body weight x exercise ratio x sex x experience, for the given reps. */
P.suggest = (e, it, inp, last) => { const n = parseInt(it.reps, 10) || 10, epley = r => 1 + r / 30, t = tagOf(e), L = P.loadInfo(e), rnd = kg => P.round(e, kg);
  const sets = (last || []).filter(x => x.kg > 0 && x.reps > 0); if (sets.length && !/[a-z]/i.test(it.reps)) { const best = Math.max(...sets.map(x => x.kg * epley(x.reps))); return { kg: rnd(best / epley(n) * 0.95), unit: L.unit, src: 'last' }; }
  if (!L.kind || /[a-z]/i.test(it.reps)) return null; const bw = +inp.bodyweight; if (!(bw >= 30 && bw <= 250)) return null;
  const careful = (inp.limits || []).some(l => ['heart', 'blood_pressure', 'pregnant'].includes(l)), lv = { beginner: 1, intermediate: 2, advanced: 3 }[inp.level] || 1, low = P.lower.includes(t.pattern);
  if (L.kind === 'kb') { const kb = inp.sex === 'female' ? [8, 12, 16] : inp.sex === 'male' ? [12, 16, 20] : [10, 12, 16]; return { kg: careful ? kb[0] : kb[lv - 1], unit: '', src: 'est' }; }
  const ratio = t.brand ? t.ratio : P.ratios[e.name][0], sex = inp.sex === 'male' ? 1 : inp.sex === 'female' ? (low ? 0.75 : 0.6) : (low ? 0.87 : 0.8);
  return { kg: rnd(bw * ratio * sex * [0, 0.6, 1, 1.25][lv] * (epley(10) / epley(n)) * (careful ? 0.7 : 1)), unit: L.unit, src: 'est' }; };

/* ---------- adaptive engine: every workout is built fresh from muscle recovery, logged strength and the member's feedback ---------- */
const MUSCLES = P.muscles = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Core', 'Quads', 'Hamstrings', 'Glutes', 'Calves'];
const BIG = new Set(['Chest', 'Back', 'Shoulders', 'Quads', 'Hamstrings', 'Glutes']);
const COMPOUND = new Set(['squat', 'lunge', 'hinge', 'hpush', 'vpush', 'hpull', 'vpull']);
const SECONDARY = { hpush: { Triceps: 0.5, Shoulders: 0.4 }, chest_iso: { Shoulders: 0.3 }, vpush: { Triceps: 0.5, Chest: 0.2 }, hpull: { Biceps: 0.5, Shoulders: 0.3 }, vpull: { Biceps: 0.5 }, rear_delt: { Back: 0.3 },
  squat: { Glutes: 0.5, Core: 0.3 }, lunge: { Glutes: 0.6, Hamstrings: 0.3 }, hinge: { Glutes: 0.6, Back: 0.4, Core: 0.3 }, hamstring: { Glutes: 0.2 }, glute: { Hamstrings: 0.4 } };
const PRIMARY = { squat: 'Quads', lunge: 'Quads', quad_iso: 'Quads', hinge: 'Hamstrings', hamstring: 'Hamstrings', glute: 'Glutes', calves: 'Calves', hpush: 'Chest', chest_iso: 'Chest', vpush: 'Shoulders', shoulder_iso: 'Shoulders', rear_delt: 'Shoulders', hpull: 'Back', vpull: 'Back', biceps: 'Biceps', triceps: 'Triceps', core: 'Core' };
const ts = d => new Date(String(d).replace(' ', 'T')).getTime(), epley = r => 1 + r / 30;
const hash = x => { let h = 2166136261; for (const c of String(x)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000; };
/** Muscles an exercise works: 1 for the main one, less for helpers. */
P.musclesOf = e => { const t = tagOf(e), m = {}, prim = MUSCLES.includes(e.muscle) ? e.muscle : PRIMARY[t.pattern];
  if (prim) m[prim] = 1; else if (e.muscle === 'Full body') for (const k of ['Quads', 'Glutes', 'Back', 'Shoulders', 'Core']) m[k] = 0.5;
  for (const [k, v] of Object.entries(SECONDARY[t.pattern] || {})) if (!m[k]) m[k] = v; return m; };
/** Recovery 0-100% per muscle. Each session needs 24 h plus 8 h per hard set on that muscle (up to 5 days) to wear off. */
P.recovery = (sets, byId, at, fresh = {}) => { const sess = {};
  for (const s of sets) { const e = byId[s.exercise_id], t = ts(s.date); if (!e || t > at) continue; const x = sess[String(s.date).slice(0, 13)] = sess[String(s.date).slice(0, 13)] || { t, load: {} };
    for (const [k, w] of Object.entries(P.musclesOf(e))) x.load[k] = (x.load[k] || 0) + w; }
  const out = {}; for (const k of MUSCLES) { let f = 0; for (const x of Object.values(sess)) { const n = x.load[k]; if (!n || (fresh[k] && x.t <= ts(fresh[k]))) continue;
      const need = Math.min(120, 24 + 8 * n), h = (at - x.t) / 36e5; if (h < need) f += (1 - h / need) * Math.min(1, n / 6); } out[k] = Math.max(0, Math.round(100 * (1 - Math.min(1, f)))); } return out; };
/** Estimated 1-rep max from the best set of the last 3 sessions, eased off after a break. */
P.strength = (sets, exId, at) => { const mine = sets.filter(s => s.exercise_id === exId && s.kg > 0 && s.reps > 0 && ts(s.date) <= at); if (!mine.length) return null;
  const days = [...new Set(mine.map(s => String(s.date).slice(0, 10)))].sort().reverse(), recent = mine.filter(s => days.slice(0, 3).includes(String(s.date).slice(0, 10)));
  const gap = (at - ts(days[0])) / 864e5, e1 = Math.max(...recent.map(s => s.kg * epley(s.reps))) * (gap > 60 ? 0.85 : gap > 28 ? 0.9 : gap > 14 ? 0.95 : 1);
  return { e1rm: Math.round(e1 * 10) / 10, sessions: days.length, last: days[0], eased: gap > 14 }; };
P.SCHEMES = { strength: { heavy: [4, '4-6'], light: [3, '6-8'], rest: 180 }, muscle: { heavy: [4, '6-8'], light: [3, '10-12'], rest: 90 }, fitness: { heavy: [3, '8-10'], light: [3, '12-15'], rest: 60 },
  fat_loss: { heavy: [3, '10-12'], light: [3, '15'], rest: 45 }, endurance: { heavy: [3, '12-15'], light: [2, '20'], rest: 30 } };
P.SPLITS = { auto: ['Let recovery decide', null], full: ['Full body', [['Full body', MUSCLES]]], upper_lower: ['Upper / lower', [['Upper body', ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Core']], ['Lower body', ['Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core']]]],
  ppl: ['Push / pull / legs', [['Push', ['Chest', 'Shoulders', 'Triceps']], ['Pull', ['Back', 'Biceps', 'Core']], ['Legs', ['Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core']]]] };
P.profileOf = inp => { const pr = (inp.profiles || [])[+inp.profile || 0]; return pr ? { ...inp, equipment: pr.equipment || [], brands: pr.brands || [] } : inp; };
const careful = inp => (inp.limits || []).some(l => ['heart', 'blood_pressure', 'pregnant'].includes(l));
/** Score every exercise the member can do today. ctx = { sets, prefs, fresh, at, seed } */
P.rank = (exercises, inp0, ctx) => { const inp = P.profileOf(inp0), byId = Object.fromEntries(exercises.map(e => [e.id, e])), rec = P.recovery(ctx.sets, byId, ctx.at, ctx.fresh), prefs = ctx.prefs || {};
  const pool = P.pool(exercises, inp).filter(e => prefs[e.id] !== 'exclude'), avg = ms => { const x = ms.filter(m => m !== 'Core'); return x.reduce((a, m) => a + rec[m], 0) / x.length; };
  let focus = null, allowed = MUSCLES; const sp = P.SPLITS[inp.split] && P.SPLITS[inp.split][1];
  if (sp) { [focus, allowed] = sp.reduce((b, o) => avg(o[1]) > avg(b[1]) ? o : b); } else { const ready = MUSCLES.filter(m => m !== 'Core' && rec[m] >= 60); if (ready.filter(m => BIG.has(m)).length >= 2) allowed = [...ready, 'Core']; }
  const recent = {}; for (const s of ctx.sets) { const d = (ctx.at - ts(s.date)) / 864e5; if (d >= 0 && d < 10) recent[s.exercise_id] = Math.min(recent[s.exercise_id] ?? 99, d); }
  const vw = { low: -0.4, med: 0.5, high: 1.2 }[inp.variety || 'med'], day = new Date(ctx.at).toDateString();
  const scored = pool.map(e => { if (e.pattern === 'conditioning' || e.pattern === 'other') return null; const ms = P.musclesOf(e), prim = Object.keys(ms).find(k => ms[k] === 1); if (!prim || !allowed.includes(prim)) return null;
    const r = rec[prim]; if (r < 25) return null;
    let sc = r / 100 * 3 + Object.entries(ms).filter(([, v]) => v < 1).reduce((a, [k, v]) => a + (rec[k] - 50) / 100 * v, 0);
    if (COMPOUND.has(e.pattern)) sc += inp.level === 'beginner' && e.equipment === 'Barbell' ? 0.4 : 1; if (inp.level === 'beginner' && e.equipment === 'Machine') sc += 0.3; if (e.brand) sc += 0.5; if (BIG.has(prim)) sc += 0.6; if (ctx.sets.some(x => x.exercise_id === e.id)) sc += 0.4; // big muscles first; exercises with known strength are favoured a little
    if (prefs[e.id] === 'more') sc += 1.2; if (prefs[e.id] === 'less') sc -= 1.5; if (recent[e.id] != null) sc -= vw * (1 - recent[e.id] / 10);
    sc += hash(`${ctx.seed || 0}|${e.id}|${day}`) * (inp.variety === 'low' ? 0.2 : 0.7);
    return { e, prim, ms, r, sc }; }).filter(Boolean).sort((a, b) => b.sc - a.sc);
  const fresh50 = scored.filter(c => c.r >= 50); if (fresh50.length >= (P.perSession[inp.minutes] || 5)) scored.splice(0, scored.length, ...fresh50); // tired muscles only when nothing else fits
  return { inp, rec, pool, scored, focus, byId }; };
/** Sets, reps and weight for one exercise: from its estimated 1RM (or a first-time estimate), for today's heavy or light scheme. */
P.dose = (e, inp, ctx, heavy, first) => { const sch = P.SCHEMES[inp.goal] || P.SCHEMES.fitness, iso = !COMPOUND.has(tagOf(e).pattern), cf = careful(inp);
  let [sets, reps] = heavy && !iso && !cf ? sch.heavy : sch.light; sets = Math.max(2, sets + (inp.level === 'beginner' ? -1 : inp.level === 'advanced' && !iso ? 1 : 0)); if (cf) { sets = Math.min(3, sets); if (parseInt(reps, 10) < 10) reps = '10-12'; }
  const it = { exercise_id: e.id, name: e.name, sets, reps, rest_sec: iso ? Math.min(sch.rest, 90) : sch.rest, weight_kg: null, unit: P.loadInfo(e).unit, src: null, notes: [] };
  const st = P.strength(ctx.sets, e.id, ctx.at), n = parseInt(reps, 10) || 10; let e1 = st && st.e1rm;
  if (e1) it.src = st.eased ? 'eased' : 'history'; else { const g = P.suggest(e, { reps: '10' }, inp, []); if (g && g.kg) { e1 = g.kg * epley(10); it.src = 'est'; } }
  if (e1 && P.loadInfo(e).kind) { it.weight_kg = P.round(e, e1 / epley(n) * 0.95 * (cf ? 0.85 : 1)); it.e1rm = Math.round(e1); }
  if (st && st.sessions >= 3 && st.sessions % 4 === 3 && !iso && !cf && first) { it.max = true; it.notes.push('Max effort: on the last set, do as many good reps as you can. It sharpens your strength estimate.'); }
  if (inp.warmup && first && it.weight_kg >= 20) it.notes.push(`Warm up first: 8 reps at ${P.round(e, it.weight_kg * 0.5)} kg, then 5 at ${P.round(e, it.weight_kg * 0.7)} kg.`);
  if (it.unit) it.notes.unshift(`Weight is ${it.unit}.`); return it; };
/** Build one workout for the moment ctx.at. */
P.build = (exercises, inp0, ctx) => { const R = P.rank(exercises, inp0, ctx), inp = R.inp, n = P.perSession[inp.minutes] || 5, picked = [], perM = {}, perP = {};
  for (const c of R.scored) { if (picked.length >= n) break; if ((perM[c.prim] || 0) >= 2 || (perP[c.e.pattern] || 0) >= (COMPOUND.has(c.e.pattern) ? 1 : 2)) continue; picked.push(c); perM[c.prim] = (perM[c.prim] || 0) + 1; perP[c.e.pattern] = (perP[c.e.pattern] || 0) + 1; }
  picked.sort((a, b) => COMPOUND.has(b.e.pattern) - COMPOUND.has(a.e.pattern) || b.sc - a.sc);
  const sessions = new Set(ctx.sets.filter(s => { const d = (ctx.at - ts(s.date)) / 864e5; return d >= 0 && d < 14; }).map(s => String(s.date).slice(0, 13))).size, heavy = sessions % 2 === 0 && !careful(inp);
  const items = picked.map((c, i) => Object.assign(P.dose(c.e, inp, ctx, heavy, i === 0), { muscle: c.prim, why: `${c.prim} ${c.r}% recovered` }));
  if (inp.cardio) { const g = P.goals[inp.goal] || {}, fin = (g.finisher || { sets: 5, reps: '30 s', rest: 30 }), c = R.pool.filter(e => e.pattern === 'conditioning');
    if (c.length && !careful(inp)) { const e = c[Math.floor(hash(`${ctx.seed || 0}|${new Date(ctx.at).toDateString()}`) * c.length)]; items.push({ exercise_id: e.id, name: e.name, sets: fin.sets, reps: fin.reps, rest_sec: fin.rest, weight_kg: null, unit: '', src: null, notes: ['Cardio finisher.'], muscle: 'Cardio', why: 'Cardio finisher', finisher: true }); } }
  const top = [...new Set(picked.map(c => c.prim))].slice(0, 3), names = top.length > 1 ? top.slice(0, -1).join(', ') + ' and ' + top[top.length - 1] : top[0] || 'Full body';
  const mins = Math.round(items.reduce((a, it) => a + it.sets * (40 + it.rest_sec), 0) / 60) + (inp.warmup ? 5 : 0);
  return { title: R.focus || names, heavy, items, rec: R.rec, minutes: mins }; };
/** Swap one exercise for the next-best one for the same muscle. */
P.swap = (exercises, inp, ctx, w, j) => { const R = P.rank(exercises, inp, ctx), it = w.items[j], tried = it.tried || [it.exercise_id], used = new Set(w.items.map(x => x.exercise_id));
  let c = R.scored.find(x => x.prim === it.muscle && !used.has(x.e.id) && !tried.includes(x.e.id)) || R.scored.find(x => x.prim === it.muscle && !used.has(x.e.id)); if (!c) return false;
  w.items[j] = Object.assign(P.dose(c.e, R.inp, ctx, w.heavy, j === 0), { muscle: c.prim, why: `${c.prim} ${c.r}% recovered`, tried: [...tried, c.e.id] }); return true; };
/** Training days: a 2-week roster that repeats from the member's chosen start date (slots 0-13). */
const dayDiff = (a, b) => Math.round((ts(b + 'T00:00:00') - ts(a + 'T00:00:00')) / 864e5);
P.slot = (inp, date) => ((dayDiff(inp.rosterStart || date, date) % 14) + 14) % 14;
P.isTrain = (inp, date) => Array.isArray(inp.roster) ? inp.roster.map(Number).includes(P.slot(inp, date)) : (inp.weekdays || []).map(Number).includes(((new Date(date + 'T00:00:00').getDay() + 6) % 7) + 1);
/** The days ahead: a workout on each roster day, each one built as if the earlier ones were done. */
P.ahead = (exercises, inp, ctx, start, n = 14) => { let sets = [...ctx.sets]; const days = [];
  for (let i = 0; i < n; i++) { const date = addDays(start, i);
    if (!P.isTrain(inp, date)) { days.push({ rest: true, date }); continue; }
    const w = P.build(exercises, inp, { ...ctx, sets, at: ts(date + 'T09:00') }); days.push({ rest: false, ...w, date });
    for (const it of w.items) for (let k = 0; k < it.sets; k++) sets.push({ date: date + 'T09:00', exercise_id: it.exercise_id, kg: it.weight_kg || 0, reps: parseInt(it.reps, 10) || 10 }); }
  return days; };

/* ---------- demo backend ---------- */
TH.SEED_HOOKS.push(db => { db.premium = [...TH.PREMIUM_DEFAULT]; db.planner = {}; let n = 400;
  for (const [pre, list] of Object.entries(P.catalog)) for (const [name, muscle] of list) db.exercises.push({ id: n++, name: `${pre} ${name}`, muscle, equipment: 'Machine', video: '', instructions: '', status: 'approved', author: 1 }); });
const baseMock = TH.MockAPI;
TH.MockAPI = function () {
  const api = baseMock(), X = () => api._ctx(), R = fn => X().run(fn);
  Object.assign(api, {
    planner: () => R(() => { const { db, me } = X(); const p = (db.programs || []).find(x => x.personal && x.trainer === me), e = p && (db.enrollments || []).find(x => x.program === p.id && x.user === me);
      const pp = (db.plannerPrefs || {})[me] || {}; return { inputs: (db.planner || {})[me] || null, prefs: pp.prefs || {}, fresh: pp.fresh || {}, program_id: p ? p.id : null, start: e ? e.start : null }; }),
    plannerHistory: () => R(() => { const { db, me } = X(), from = addDays(today(), -180);
      return { sets: db.sessions.filter(s => s.user === me && s.date.slice(0, 10) >= from).flatMap(s => s.sets.map(x => ({ date: s.date, exercise_id: x.exercise_id, kg: x.kg, reps: x.reps }))) }; }),
    savePlannerSettings: d => R(() => { const { db, me, fail, modsFor } = X(); if (!modsFor(me).planner) fail('The AI planner is a Premium feature.');
      if (d.inputs) { db.planner = db.planner || {}; db.planner[me] = d.inputs; } db.plannerPrefs = db.plannerPrefs || {}; const pp = db.plannerPrefs[me] = db.plannerPrefs[me] || {};
      if (d.prefs) pp.prefs = Object.fromEntries(Object.entries(d.prefs).filter(([, v]) => ['more', 'less', 'exclude'].includes(v)).slice(0, 300)); if (d.fresh) pp.fresh = d.fresh; return true; }),
    startPlanned: d => R(() => { const { db, me, id, fail, modsFor } = X(); if (!modsFor(me).planner) fail('The AI planner is a Premium feature.');
      const ok = new Set(db.exercises.filter(e => e.status === 'approved').map(e => e.id)), items = (d.items || []).filter(it => ok.has(+it.exercise_id)).map(it => ({ exercise_id: +it.exercise_id, sets: Math.max(1, Math.min(20, +it.sets || 3)), reps: String(it.reps || '10').slice(0, 12), weight_kg: it.weight_kg === '' || it.weight_kg == null ? null : Math.max(0, +it.weight_kg), rest_sec: Math.max(0, Math.min(600, +it.rest_sec || 0)), superset: '', notes: String(it.notes || '').slice(0, 200) }));
      if (!items.length) fail('The workout has no exercises.'); let w = db.workouts.find(x => x.author === me && x.planner_today); if (!w) { w = { id: id(), author: me, is_template: false, assigned: [], notes: '', planner_today: true }; db.workouts.push(w); }
      Object.assign(w, { title: String(d.title || 'Today\'s workout').slice(0, 60), items, deleted: false }); return { workout_id: w.id }; }),
    savePlanner: d => R(() => { const { db, me, id, fail, modsFor, role } = X(); if (!['client', 'solo'].includes(role())) fail('The planner is for members.');
      if (!modsFor(me).planner) fail('The AI planner is a Premium feature.');
      const g = P.goals[d.inputs && d.inputs.goal]; if (!g) fail('Pick a goal.'); if (!/^\d{4}-\d{2}-\d{2}$/.test(d.start || '')) fail('Pick a start date.');
      if (P.clearance.some(l => (d.inputs.limits || []).includes(l)) && !d.inputs.cleared) fail('Tick the box to confirm a doctor has cleared you to exercise.');
      const ok = new Set(db.exercises.filter(e => e.status === 'approved').map(e => e.id)), days = (d.days || []).slice(0, 14);
      if (!days.some(x => !x.rest)) fail('The plan has no training days.');
      for (const p of db.programs.filter(x => x.personal && x.trainer === me)) { db.enrollments = db.enrollments.filter(e => e.program !== p.id); db.workouts.forEach(w => { if (w.program === p.id) w.deleted = true; }); }
      db.programs = db.programs.filter(x => !(x.personal && x.trainer === me));
      const p = { id: id(), trainer: me, personal: true, title: `My plan: ${g.label}`, description: 'Built by the AI planner.', price: 0, weeks: Math.max(1, Math.min(12, +d.weeks || 4)), increment_kg: 0, status: 'private', created: today() };
      p.days = days.map(x => { if (x.rest) return { rest: true }; const items = (x.items || []).filter(it => ok.has(+it.exercise_id)).map(it => ({ exercise_id: +it.exercise_id, sets: Math.max(1, Math.min(20, +it.sets || 3)), reps: String(it.reps || '10').slice(0, 12), weight_kg: it.weight_kg === '' || it.weight_kg == null ? null : Math.max(0, +it.weight_kg), rest_sec: Math.max(0, Math.min(600, +it.rest_sec || 0)), superset: '', notes: String(it.notes || '').slice(0, 120) }));
        if (!items.length) return { rest: true }; const w = { id: id(), author: me, is_template: false, assigned: [], program: p.id, notes: '', title: String(x.title || 'Workout').slice(0, 60), items }; db.workouts.push(w); return { workout: w.id }; });
      p.workouts = [...new Set(p.days.filter(x => x.workout).map(x => x.workout))]; db.programs.push(p);
      db.enrollments.push({ id: id(), user: me, program: p.id, start: d.start, by: me, created: today() });
      db.planner = db.planner || {}; db.planner[me] = d.inputs; return { program_id: p.id }; }),
    upgradeSolo: () => R(() => { const { db, me, user, fail } = X(); if (user(me).role !== 'solo') fail('Only solo members have a membership.'); user(me).sub_status = 'active'; return true; }),
  });
  const baseMe = api.me; api.me = async () => lockFlags(await baseMe());
  const baseLog = api.logSession; api.logSession = async d => { const r = await baseLog(d); if (TH.ui && TH.ui.st) TH.ui.st.ai = null; return r; }; // new sets change recovery and strength
  return api;
};
const lockFlags = m => { m.locked = m.locked || []; m.modules = { ...m.modules, _locked_planner: m.locked.includes('planner') }; return m; };
const baseRest = TH.RestAPI;
TH.RestAPI = function (cfg) {
  const api = baseRest(cfg);
  const call = async (method, path, body) => { const res = await fetch(cfg.root + path, { method, credentials: 'same-origin', headers: { 'X-WP-Nonce': cfg.nonce, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({})); if (!res.ok) throw new Error(data.message || 'Something went wrong.'); return data; };
  Object.assign(api, { planner: () => call('GET', '/planner'), savePlanner: d => call('POST', '/planner', d), plannerHistory: () => call('GET', '/planner/history'), savePlannerSettings: d => call('POST', '/planner/settings', d), startPlanned: d => call('POST', '/planner/workout', d), upgradeSolo: async () => { throw new Error('Upgrade in the Trainer Hub app on your phone.'); } });
  const baseMe = api.me; api.me = async () => lockFlags(await baseMe());
  const baseLog = api.logSession; api.logSession = async d => { const r = await baseLog(d); if (TH.ui && TH.ui.st) TH.ui.st.ai = null; return r; }; // new sets change recovery and strength
  return api;
};

/* ---------- AI planner page: Today / Next 2 weeks / Recovery / Settings tabs ---------- */
const monday = d => addDays(d, -((new Date(d + 'T00:00:00').getDay() + 6) % 7));
const DOWS = d => new Date(d + 'T00:00:00').toLocaleDateString('en-AU', { weekday: 'short' });
const defaults = () => ({ v: 2, goal: 'muscle', level: 'beginner', split: 'auto', minutes: 45, variety: 'med', warmup: true, cardio: false, rosterStart: today(), roster: [0, 2, 4, 7, 9, 11],
  profiles: [{ name: 'My gym', equipment: ['Bodyweight', 'Dumbbell', 'Barbell', 'Machine', 'Cable'], brands: [] }, { name: 'Home', equipment: ['Bodyweight', 'Dumbbell'], brands: [] }], profile: 0, bodyweight: '', sex: '', limits: [], other: '', cleared: false });
/** Older saved answers: bodyweight was always on, and the schedule was one week of weekdays. */
const migrate = inp => { if (inp.v >= 2) return inp; for (const p of inp.profiles || []) if (!(p.equipment || []).includes('Bodyweight')) p.equipment = ['Bodyweight', ...(p.equipment || [])];
  if (!Array.isArray(inp.roster)) { inp.rosterStart = monday(today()); const wd = (inp.weekdays || [1, 3, 5]).map(Number); inp.roster = [...wd.map(d => d - 1), ...wd.map(d => d + 6)]; } inp.v = 2; return inp; };
const needsClear = i => P.clearance.some(l => (i.limits || []).includes(l)) && !i.cleared;
const upsell = me => `<div class="head"><div><h1>AI planner</h1><p>A coach in your pocket that builds every workout around you.</p></div><span class="pill hot">Premium</span></div>
  <div class="card"><h3>Workouts that adapt every time you train</h3><ul class="sm" style="line-height:1.8;margin:8px 0 14px"><li>Tracks how recovered each muscle is and trains the fresh ones</li><li>Learns your strength from every set you log and sets the weight and reps for you</li><li>Uses the machines at your gym, works around injuries, and learns which exercises you like</li></ul>
  ${me.subscription ? `<p>Included with Premium: <b>${money(me.subscription.price)} a year</b>.</p>` : ''}${A().demo ? '<button class="btn p" data-act="goprem">Upgrade to Premium (demo, no charge)</button>' : '<p class="mut">Upgrade in the Trainer Hub app on your phone, then come back here.</p>'}</div>`;
const load = async () => { const st = ui().st; if (st.ai) return st.ai;
  const [saved, exs, hist] = await Promise.all([A().planner(), A().exercises(), A().plannerHistory()]);
  const inp = migrate(saved.inputs ? { ...defaults(), ...saved.inputs, v: saved.inputs.v || 1 } : defaults()); if (!inp.profiles || !inp.profiles.length) inp.profiles = defaults().profiles; inp.profile = Math.min(+inp.profile || 0, inp.profiles.length - 1);
  if (!inp.bodyweight && st.me.modules.weight_loss) { const w = await A().weighins(st.me.id).catch(() => null); if (w && w.current) inp.bodyweight = Math.round(w.current * 10) / 10; }
  st.ai = { inp, prefs: saved.prefs || {}, fresh: saved.fresh || {}, exs, sets: hist.sets || [], seed: 0, setup: !saved.inputs, program_id: saved.program_id, w: null, ahead: null }; return st.ai; };
const ctxOf = ai => ({ sets: ai.sets, prefs: ai.prefs, fresh: ai.fresh, at: Date.now(), seed: ai.seed });
const persist = ai => A().savePlannerSettings({ inputs: ai.inp, prefs: ai.prefs, fresh: ai.fresh });
const rebuild = ai => { ai.w = needsClear(ai.inp) ? null : P.build(ai.exs, ai.inp, ctxOf(ai)); ai.ahead = null; };
const kgTxt = it => it.weight_kg != null ? `${it.weight_kg} kg${it.unit ? ' ' + it.unit : ''}` : '';
const srcTxt = it => ({ history: `from your logged sets${it.e1rm ? ` (est. max ${it.e1rm} kg)` : ''}`, eased: 'eased back after a break', est: 'first-time estimate', mine: 'your choice' })[it.src] || '';
const recColor = v => v >= 80 ? '#16a34a' : v >= 50 ? '#d97706' : '#dc2626';
const TABS = [['today', 'Today'], ['plan', 'Next 2 weeks'], ['recovery', 'Recovery'], ['settings', 'Settings']];
TH.plannerView = async () => { const st = ui().st, me = st.me; if (!me.modules.planner) return me.locked && me.locked.includes('planner') ? upsell(me) : '<div class="empty">The AI planner is switched off.</div>';
  const ai = await load(), i = ai.inp; if (ai.setup) st.tab.aitab = 'settings'; const tab = st.tab.aitab || 'today';
  if (!ai.w && !ai.setup && !needsClear(i)) rebuild(ai);
  const pr = i.profiles[i.profile] || i.profiles[0], body = { today: todayTab, plan: planTab, recovery: recoveryTab, settings: settingsTab }[tab](ai);
  return `<div class="head"><div><h1>AI planner</h1><p>Every workout is built fresh from your muscle recovery, the strength you've logged, your goal and your gym.</p></div>
    ${ai.setup ? '' : `<label class="aiprofq"><span class="mut sm">Training at</span><select data-aiquickprof aria-label="Gym profile">${i.profiles.map((x, k) => `<option value="${k}" ${+i.profile === k ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>`}</div>
  <div class="seg aitabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" class="${tab === k ? 'on' : ''}" data-act="aitab" data-v="${k}" ${ai.setup && k !== 'settings' ? 'disabled' : ''}>${l}</button>`).join('')}</div>
  ${body}`; };
const todayTab = ai => { const i = ai.inp, w = ai.w, t = today(), train = P.isTrain(i, t);
  if (needsClear(i)) return '<div class="card"><h3>One thing first</h3><p>You told us about a condition where a doctor should OK exercise first. Tick "A doctor has cleared me" under Settings › Health and your workouts appear here.</p><button class="btn p" data-act="aitab" data-v="settings">Open settings</button></div>';
  const rec = w.rec, strip = P.muscles.map(m => `<span class="recchip" title="${m} ${rec[m]}% recovered"><i style="background:${recColor(rec[m])}"></i>${m} ${rec[m]}%</span>`).join('');
  return `<div class="card aiw"><div class="ch"><div><span class="pill ${w.heavy ? 'hot' : ''}">${w.heavy ? 'Heavy day' : 'Lighter day'}</span> ${train ? '<span class="pill ok">Training day</span>' : '<span class="pill">Rest day in your roster</span>'}<h2 style="margin:6px 0 2px">Today: ${esc(w.title)}</h2><p class="mut sm" style="margin:0">${w.items.length} exercises · about ${w.minutes} min · ${esc(P.goals[i.goal].label)}</p></div><button class="btn s" data-act="aiagain">↻ New workout</button></div>
    ${train ? '' : '<p class="sm" style="margin:8px 0 0">Today is a rest day in your roster. Rest up, or train anyway: this workout only uses muscles that have recovered.</p>'}
    ${w.items.length ? '' : '<p class="sm" style="color:#b45309">Nothing fits right now: your muscles may still be recovering, or your equipment and limits rule most exercises out. Try "New workout" or check your gym profile.</p>'}
    <div class="aiitems">${w.items.map((it, j) => `<div class="aiit"><div class="aih"><div><b>${esc(it.name)}</b>${it.max ? ' <span class="pill hot">Max effort</span>' : ''}${it.finisher ? ' <span class="pill">Finisher</span>' : ''}<br><span class="mut sm">${esc(it.why || '')}</span></div>
      <div class="aidose"><span class="num">${it.sets} × ${esc(it.reps)}</span>${it.weight_kg != null ? `<label class="aikg"><input type="number" min="0" step="0.5" data-aikg="${j}" value="${it.weight_kg}" aria-label="Weight for ${esc(it.name)}"> kg${it.unit ? ' ' + it.unit : ''}</label><span class="mut" style="font-size:11px">${esc(srcTxt(it))}</span>` : ''}</div></div>
      ${it.notes && it.notes.filter(n => !/^Weight is/.test(n)).length ? `<p class="sm" style="margin:4px 0 0">${it.notes.filter(n => !/^Weight is/.test(n)).map(esc).join(' ')}</p>` : ''}
      <div class="row aiacts"><button type="button" class="btn s ghost" data-act="aiswap" data-j="${j}">Swap</button>${it.finisher ? '' : `<button type="button" class="btn s ghost ${ai.prefs[it.exercise_id] === 'more' ? 'on' : ''}" data-act="aipref" data-id="${it.exercise_id}" data-v="more" title="Recommend more often">👍 More</button><button type="button" class="btn s ghost ${ai.prefs[it.exercise_id] === 'less' ? 'on' : ''}" data-act="aipref" data-id="${it.exercise_id}" data-v="less" title="Recommend less often">👎 Less</button><button type="button" class="btn s ghost" data-act="aipref" data-id="${it.exercise_id}" data-v="exclude" title="Never suggest this">Exclude</button>`}<button type="button" class="btn s ghost" data-act="airemove" data-j="${j}">Remove</button></div></div>`).join('')}</div>
    <div class="row end" style="margin-top:12px"><button class="btn p" data-act="aistart" ${w.items.length ? '' : 'disabled'}>Start workout</button></div></div>
  <div class="card"><div class="ch" style="margin:0 0 6px"><h3 style="margin:0">Recovery</h3><button class="btn s ghost" data-act="aitab" data-v="recovery">Details</button></div><div class="recstrip">${strip}</div></div>`; };
const planTab = ai => { const i = ai.inp; if (needsClear(i)) return todayTab(ai); const from = i.rosterStart > today() ? i.rosterStart : today();
  if (!ai.ahead) ai.ahead = P.ahead(ai.exs, i, ctxOf(ai), from, 14);
  return `<div class="card"><div class="ch"><div><h3>Your next 2 weeks</h3><p class="mut sm" style="margin:2px 0 0">From ${fmtDate(from)}, following your roster. Each workout is planned as if you did the ones before it; today's workout always adapts to what you actually log.</p></div><button class="btn p" data-act="aiaheadsave">Put it on my calendar</button></div>
  <div class="pldays">${ai.ahead.map(d => { const dow = new Date(d.date + 'T00:00:00').toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'short' });
    return d.rest ? `<div class="plday rest"><b>${dow}</b><span class="mut sm">Rest</span></div>` : `<div class="plday"><div class="ch" style="margin:0 0 6px"><b>${dow} · ${esc(d.title)}</b><span class="mut sm">${d.heavy ? 'Heavy' : 'Lighter'} · ${d.items.length} exercises</span></div><table class="stack"><tbody>${d.items.map(it => `<tr><td>${esc(it.name)}</td><td class="n">${it.sets} × ${esc(it.reps)}</td><td class="n">${esc(kgTxt(it))}</td></tr>`).join('')}</tbody></table></div>`; }).join('')}</div></div>`; };
const recoveryTab = ai => { const rec = ai.w ? ai.w.rec : P.recovery(ai.sets, Object.fromEntries(ai.exs.map(e => [e.id, e])), Date.now(), ai.fresh), prefs = Object.entries(ai.prefs), exName = id => (ai.exs.find(e => e.id === +id) || {}).name || 'Exercise';
  return `<div class="g2" style="align-items:start"><div class="card"><h3>Muscle recovery</h3><p class="mut sm" style="margin:0 0 8px">Worked muscles need 1 to 5 days to recover, depending on how many hard sets they did. Fresh muscles get trained first. Feeling fine already? Mark a muscle fresh.</p>
    ${P.muscles.map(m => `<div class="recrow"><span>${m}</span><div class="recbar"><i style="width:${rec[m]}%;background:${recColor(rec[m])}"></i></div><b>${rec[m]}%</b>${rec[m] < 100 ? `<button type="button" class="btn s ghost" data-act="aifresh" data-m="${m}">Fresh</button>` : '<span></span>'}</div>`).join('')}</div>
  <div class="card"><h3>Your exercise preferences</h3>${prefs.length ? `<ul class="list">${prefs.map(([id, v]) => `<li><span>${esc(exName(id))}</span><span class="row"><span class="pill ${v === 'exclude' ? 'warn' : v === 'more' ? 'ok' : ''}">${{ more: 'More often', less: 'Less often', exclude: 'Excluded' }[v]}</span><button class="btn s ghost" data-act="aipref" data-id="${id}" data-v="">Reset</button></span></li>`).join('')}</ul>` : '<p class="mut sm">Use 👍 More, 👎 Less and Exclude on any exercise in today\'s workout. Your choices show here.</p>'}</div></div>`; };
const chk = (name, v, on, label) => `<label class="chk"><input type="checkbox" name="${name}" value="${v}" ${on ? 'checked' : ''}> ${label}</label>`;
const settingsTab = ai => { const i = ai.inp, slots = Array.from({ length: 14 }, (_, k) => addDays(i.rosterStart, k));
  return `${ai.setup ? '<div class="card"><h3>Let\'s set you up</h3><p class="mut sm" style="margin:0">Everything here saves as you go. When you\'re done, tap "Build my first workout" at the bottom.</p></div>' : '<p class="mut sm" style="margin:0 0 10px">Changes save as you make them and your workout updates straight away.</p>'}
  <div data-aiset>
  <div class="card"><h3>Goal and training</h3><div class="g2"><div class="plgoals">${Object.entries(P.goals).map(([k, g]) => `<label class="plopt"><input type="radio" name="goal" value="${k}" ${i.goal === k ? 'checked' : ''}><span>${esc(g.label)}</span></label>`).join('')}</div>
    <div><label class="f">Experience<select name="level">${Object.entries(P.levels).map(([k, l]) => `<option value="${k}" ${i.level === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="f">Split<select name="split">${Object.entries(P.SPLITS).map(([k, [l]]) => `<option value="${k}" ${i.split === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="f">Workout length<select name="minutes">${Object.entries(P.perSession).map(([m, n]) => `<option value="${m}" ${+i.minutes === +m ? 'selected' : ''}>About ${m} min (${n} exercises)</option>`).join('')}</select></label>
    <label class="f">Exercise variety<select name="variety"><option value="low" ${i.variety === 'low' ? 'selected' : ''}>Low: stick with what I know</option><option value="med" ${i.variety === 'med' ? 'selected' : ''}>Medium</option><option value="high" ${i.variety === 'high' ? 'selected' : ''}>High: mix it up</option></select></label>
    <div class="row" style="gap:14px">${chk('warmup', 1, i.warmup, 'Warm-up sets')}${chk('cardio', 1, i.cardio, 'Cardio finisher')}</div></div></div></div>
  <div class="card"><h3>Schedule: your 2-week roster</h3><p class="mut sm" style="margin:0 0 8px">Pick the day your roster starts, then tick the days you usually train. It repeats every 2 weeks.</p>
    <label class="f" style="max-width:240px">Roster starts on<input type="date" name="rstart" value="${esc(i.rosterStart)}"></label>
    ${[0, 1].map(wk => `<div class="roster"><span class="rwk">Week ${wk + 1}</span>${slots.slice(wk * 7, wk * 7 + 7).map((d, k) => { const s = wk * 7 + k; return `<label class="rday${d === today() ? ' today' : ''}"><input type="checkbox" name="r" value="${s}" ${i.roster.includes(s) ? 'checked' : ''}><span>${DOWS(d)}<br><small>${+d.slice(8)} ${new Date(d + 'T00:00:00').toLocaleDateString('en-AU', { month: 'short' })}</small></span></label>`; }).join('')}</div>`).join('')}
    <p class="mut sm" style="margin:6px 0 0">${i.roster.length} training days every 2 weeks. You can still train on any day: the workout adapts.</p></div>
  <div class="card"><div class="ch"><h3 style="margin:0">Gym profiles</h3>${i.profiles.length < 4 ? '<button type="button" class="btn s" data-act="aiprofadd">+ Add a profile</button>' : ''}</div><p class="mut sm" style="margin:4px 0 10px">One for each place you train. The one you pick is used for today's workout; switch any time from the top of the page.</p>
    ${i.profiles.map((p, k) => `<div class="aiprof${+i.profile === k ? ' on' : ''}"><div class="ch" style="margin:0 0 6px"><label class="chk"><input type="radio" name="actprof" value="${k}" ${+i.profile === k ? 'checked' : ''}> <b>Use this profile</b></label>${i.profiles.length > 1 ? `<button type="button" class="btn s ghost" data-act="aiprofdel" data-k="${k}">Delete</button>` : ''}</div>
      <label class="f" style="max-width:280px">Name<input name="pname_${k}" value="${esc(p.name)}" maxlength="30"></label>
      <div class="row" style="flex-wrap:wrap;gap:12px">${P.equipment.map(([v, l]) => chk('eq_' + k, v, (p.equipment || []).includes(v), l)).join('')}</div>
      <p class="sm" style="margin:8px 0 4px"><b>Machine brands here</b> <span class="mut">(optional)</span></p><div class="row" style="flex-wrap:wrap;gap:12px">${P.brands.map(([, l, plate]) => chk('br_' + k, l, (p.brands || []).includes(l), `${l}${plate ? ' (plate-loaded)' : ''}`)).join('')}</div></div>`).join('')}</div>
  <div class="card"><h3>About you</h3><div class="g2"><label class="f">Body weight (kg)<input name="bodyweight" type="number" min="30" max="250" step="0.1" value="${esc(String(i.bodyweight || ''))}" placeholder="e.g. 75"></label><label class="f">Sex <span class="mut sm">(strength norms differ)</span><select name="sex"><option value="">Prefer not to say</option><option value="female" ${i.sex === 'female' ? 'selected' : ''}>Female</option><option value="male" ${i.sex === 'male' ? 'selected' : ''}>Male</option></select></label></div><p class="mut sm" style="margin:0">Only used for first-time weight estimates. Once you log an exercise, your own sets take over.</p></div>
  <div class="card"><h3>Health</h3><p class="mut sm" style="margin:0 0 6px">Tick anything that applies. We leave out exercises that load that area.</p><div class="row" style="flex-wrap:wrap;gap:12px">${P.limits.map(([k, l]) => chk('lim', k, i.limits.includes(k), l)).join('')}</div>
    <label class="f" style="margin-top:8px">Anything else<input name="other" maxlength="300" value="${esc(i.other || '')}" placeholder="e.g. Old rotator cuff injury on the left"></label>
    ${P.clearance.some(l => i.limits.includes(l)) ? `<div class="plclear"><label class="chk"><input type="checkbox" name="cleared" ${i.cleared ? 'checked' : ''}> A doctor has cleared me to exercise</label><p class="sm" style="margin:4px 0 0">With pregnancy, high blood pressure or a heart condition, check with your doctor before starting any new exercise program.</p></div>` : ''}
    ${i.limits.length ? `<ul class="sm plnotes">${i.limits.map(l => P.tips[l]).filter(Boolean).map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    <p class="mut sm" style="margin:0">General guidance, not medical advice. Stop any exercise that causes pain.${ui().st.me.trainers && ui().st.me.trainers.length ? ' Your trainer can see your plan.' : ''}</p></div>
  </div>
  ${ai.setup ? '<div class="row end"><button class="btn p" data-act="aisetupdone">Build my first workout</button></div>' : ''}`; };
/** Read every settings field on the page into the member's answers. */
const readSettings = (root, old) => { const q = s => root.querySelector(s), all = n => [...root.querySelectorAll(`[name="${n}"]:checked`)].map(x => x.value), val = n => (q(`[name="${n}"]`) || {}).value;
  const profiles = old.profiles.map((p, k) => ({ name: String(val('pname_' + k) || p.name).slice(0, 30), equipment: all('eq_' + k), brands: all('br_' + k) }));
  return { ...old, goal: (q('[name=goal]:checked') || {}).value || old.goal, level: val('level'), split: val('split'), minutes: +val('minutes'), variety: val('variety'), warmup: !!q('[name=warmup]:checked'), cardio: !!q('[name=cardio]:checked'),
    rosterStart: val('rstart') || old.rosterStart, roster: all('r').map(Number), profiles, profile: +((q('[name=actprof]:checked') || {}).value ?? old.profile), bodyweight: val('bodyweight') || '', sex: val('sex') || '',
    limits: all('lim'), other: String(val('other') || '').slice(0, 300), cleared: !!q('[name=cleared]:checked') }; };
let saveTimer = null;
document.addEventListener('change', e => { const root = e.target.closest && e.target.closest('[data-aiset]'); if (!root) return; const ai = ui().st.ai; if (!ai) return;
  const before = JSON.stringify([ai.inp.rosterStart, ai.inp.limits, ai.inp.profile, ai.inp.profiles.map(p => p.name)]); ai.inp = readSettings(root, ai.inp);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ai.inp.rosterStart)) ai.inp.rosterStart = today(); if (!ai.setup) rebuild(ai);
  clearTimeout(saveTimer); saveTimer = setTimeout(() => persist(ai).then(() => ui().toast('Saved')).catch(err => ui().toast(err.message)), 250);
  if (JSON.stringify([ai.inp.rosterStart, ai.inp.limits, ai.inp.profile, ai.inp.profiles.map(p => p.name)]) !== before) ui().render(); }); // re-draw labels that depend on the change
document.addEventListener('change', e => { const t = e.target; if (!t.dataset) return; const ai = ui().st.ai; if (!ai) return;
  if (t.dataset.aikg != null) { const it = ai.w && ai.w.items[+t.dataset.aikg]; if (it) { it.weight_kg = t.value === '' ? null : +t.value; it.src = 'mine'; } }
  if (t.dataset.aiquickprof != null) { ai.inp.profile = +t.value; rebuild(ai); persist(ai).then(() => ui().toast(`Training at ${ai.inp.profiles[ai.inp.profile].name}`)); ui().render(); } });
TH.ACTIONS.aitab = d => { ui().st.tab.aitab = d.v; return ui().render(); };
TH.ACTIONS.aisetupdone = async () => { const ai = ui().st.ai, root = document.querySelector('[data-aiset]'); if (root) ai.inp = readSettings(root, ai.inp);
  if (!ai.inp.roster.length) return ui().toast('Tick at least one training day in your roster.'); ai.setup = false; await persist(ai); rebuild(ai); ui().st.tab.aitab = 'today'; ui().toast('Here\'s your first workout'); return ui().render(); };
TH.ACTIONS.aiprofadd = async () => { const ai = ui().st.ai, root = document.querySelector('[data-aiset]'); if (root) ai.inp = readSettings(root, ai.inp);
  ai.inp.profiles.push({ name: 'Profile ' + (ai.inp.profiles.length + 1), equipment: ['Bodyweight'], brands: [] }); await persist(ai); ui().toast('Profile added: name it and tick its equipment'); return ui().render(); };
TH.ACTIONS.aiprofdel = async d => { const ai = ui().st.ai, k = +d.k, p = ai.inp.profiles[k]; if (!(await ui().dialog(`Delete "${p.name}"?`, 'This gym profile and its equipment list will be removed.', 'Delete', true))) return;
  const root = document.querySelector('[data-aiset]'); if (root) ai.inp = readSettings(root, ai.inp); ai.inp.profiles.splice(k, 1); if (+ai.inp.profile >= k && +ai.inp.profile > 0) ai.inp.profile = +ai.inp.profile - 1;
  await persist(ai); rebuild(ai); ui().toast('Profile deleted'); return ui().render(); };
TH.ACTIONS.aiagain = () => { const ai = ui().st.ai; ai.seed++; rebuild(ai); return ui().render(); };
TH.ACTIONS.aiswap = d => { const ai = ui().st.ai; if (!P.swap(ai.exs, ai.inp, ctxOf(ai), ai.w, +d.j)) ui().toast('No other exercise fits that muscle with your equipment and limits.'); return ui().render(); };
TH.ACTIONS.airemove = d => { const ai = ui().st.ai; ai.w.items.splice(+d.j, 1); return ui().render(); };
TH.ACTIONS.aipref = async d => { const ai = ui().st.ai, id = +d.id; if (!d.v || ai.prefs[id] === d.v) delete ai.prefs[id]; else ai.prefs[id] = d.v; await persist(ai);
  if (d.v === 'exclude' && ai.w) { const j = ai.w.items.findIndex(x => x.exercise_id === id); if (j >= 0 && !P.swap(ai.exs, ai.inp, ctxOf(ai), ai.w, j)) ai.w.items.splice(j, 1); ui().toast('Excluded. It won\'t be suggested again.'); }
  else ui().toast(!ai.prefs[id] ? 'Preference cleared' : ai.prefs[id] === 'more' ? 'Got it: you\'ll see this more often' : 'Got it: you\'ll see this less often'); ai.ahead = null; return ui().render(); };
TH.ACTIONS.aifresh = async d => { const ai = ui().st.ai; ai.fresh[d.m] = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 19); await persist(ai); rebuild(ai); ui().toast(`${d.m} marked as recovered`); return ui().render(); };
TH.ACTIONS.aiaheadsave = async () => { const ai = ui().st.ai, g = P.goals[ai.inp.goal], from = ai.ahead[0].date;
  await A().savePlanner({ inputs: ai.inp, start: from, weeks: 2, days: ai.ahead.map(x => x.rest ? { rest: true } : { rest: false, title: x.title, items: x.items.map(it => ({ exercise_id: it.exercise_id, sets: it.sets, reps: it.reps, rest_sec: it.rest_sec, weight_kg: it.weight_kg ?? null, notes: (it.notes || []).join(' ') })) }) });
  ui().st.ai = null; TH.calState && (TH.calState.date = from, TH.calState.mode = 'month'); ui().toast(`Your next 2 weeks are on your calendar (${g.label})`); return ui().go('calendar'); };
TH.ACTIONS.aistart = async () => { const ai = ui().st.ai, w = ai.w;
  const r = await A().startPlanned({ title: `${w.title}${w.heavy ? ' (heavy)' : ' (lighter)'}`, items: w.items.map(it => ({ exercise_id: it.exercise_id, sets: it.sets, reps: it.reps, rest_sec: it.rest_sec, weight_kg: it.weight_kg ?? null, notes: (it.notes || []).join(' ') })) });
  ui().st.ai = null; return ui().startWorkout(r.workout_id, 0); };
TH.ACTIONS.goprem = async () => { await A().upgradeSolo(); ui().st.me = await A().me(); ui().toast('Premium is on. Enjoy the AI planner.'); return ui().render(); };

/* ---------- admin: which features are free and which are premium for solo users ---------- */
const billBase = TH.VIEWS.billing;
TH.VIEWS.billing = async () => { const html = await billBase(), b = await A().billingSettings(), prem = new Set(b.premium || []), mods = await A().modules();
  const list = TH.MODULES.filter(m => !m.core && TH.moduleOn(m.key, mods.switches) && m.key !== 'payments');
  const card = `<form class="card" data-form="premium"><div class="ch"><div><h3>Free or Premium for solo users</h3><p class="mut sm" style="margin:2px 0 0">Solo users get Premium features while their ${money(b.solo_annual_price)} yearly membership is active. Everyone else on the free plan sees an upgrade page instead. Clients of a trainer always get everything their trainer allows, and trainers are not affected.</p></div><span class="mut sm">${prem.size} premium</span></div>
    <div class="scroll"><table class="stack"><thead><tr><th>Feature</th><th>Area</th><th>For solo users</th></tr></thead><tbody>${list.map(m => `<tr><td><b>${esc(m.name)}</b><br><span class="mut sm">${esc(m.desc)}</span></td><td>${esc(m.area)}</td><td><div class="seg" role="group" aria-label="${esc(m.name)}"><button type="button" class="${prem.has(m.key) ? '' : 'on'}" data-act="premset" data-k="${m.key}" data-v="0">Free</button><button type="button" class="${prem.has(m.key) ? 'on' : ''}" data-act="premset" data-k="${m.key}" data-v="1">Premium</button></div></td></tr>`).join('')}</tbody></table></div>
    <p class="mut sm">Features that are switched off under Modules aren't listed. Core features are always free.</p></form>`;
  const at = html.indexOf('<form class="card" data-form="billing">'); return at < 0 ? html + card : html.slice(0, at) + card + html.slice(at); };
TH.ACTIONS.premset = async d => { const b = await A().billingSettings(), set = new Set(b.premium || []); d.v === '1' ? set.add(d.k) : set.delete(d.k);
  await A().saveBillingSettings({ premium: [...set] }); ui().toast(`${TH.modByKey[d.k].name}: ${d.v === '1' ? 'Premium' : 'Free'} for solo users`); return ui().render(); };

/* Solo profile: list what Premium unlocks. */
const profBase = TH.VIEWS.profile;
TH.VIEWS.profile = async () => { const html = await profBase(), me = ui().st.me; if (me.role !== 'solo' || !me.locked || !me.locked.length) return html;
  return html + `<div class="card"><div class="ch"><h3>Premium features</h3><span class="pill hot">Premium</span></div><p class="sm">Your membership is ${me.subscription && me.subscription.status === 'trial' ? 'on a free trial' : 'not active'}. Premium unlocks: ${me.locked.map(k => `<b>${esc(TH.modByKey[k] ? TH.modByKey[k].name : k)}</b>`).join(', ')}.</p>${me.locked.includes('planner') ? '<button class="btn p s" data-go="planner">See the AI planner</button>' : ''}</div>`; };
}
