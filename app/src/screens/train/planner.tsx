/**
 * AI planner: the website's adaptive planner rules (TH.PLANNER) with a native screen.
 * Today / Next 2 weeks / Recovery / Settings, the same as the website.
 */
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text, TextInput } from '@/components/text';

import { startWorkout } from '@/components/day-event';
import { Button, Card, Chip, DateStep, Field, H2, H3, Loading, Pill, Row, Seg, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { addDays, dow, fmtDay, fmtLong, monday, parse, today } from '@/lib/dates';
import { C, F } from '@/lib/theme';
import type { Exercise } from '@/lib/types';

 
type Profile = { name: string; equipment: string[]; brands: string[] };
type Inputs = { v: number; goal: string; level: string; split: string; minutes: number; variety: string; warmup: boolean; cardio: boolean; rosterStart: string; roster: number[]; weekdays?: number[];
  profiles: Profile[]; profile: number; bodyweight: string | number; sex: string; limits: string[]; other: string; cleared: boolean };
type PlanItem = { exercise_id: number; name: string; sets: number; reps: string; rest_sec: number; weight_kg: number | null; unit?: string; why?: string; notes?: string[]; max?: boolean; finisher?: boolean; src?: string; e1rm?: number };
type Built = { title: string; heavy: boolean; items: PlanItem[]; rec: Record<string, number>; minutes: number };

const defaults = (): Inputs => ({ v: 2, goal: 'muscle', level: 'beginner', split: 'auto', minutes: 45, variety: 'med', warmup: true, cardio: false, rosterStart: today(), roster: [0, 2, 4, 7, 9, 11],
  profiles: [{ name: 'My gym', equipment: ['Bodyweight', 'Dumbbell', 'Barbell', 'Machine', 'Cable'], brands: [] }, { name: 'Home', equipment: ['Bodyweight', 'Dumbbell'], brands: [] }], profile: 0, bodyweight: '', sex: '', limits: [], other: '', cleared: false });
const migrate = (inp: Inputs): Inputs => {
  if (inp.v >= 2) return inp;
  for (const p of inp.profiles || []) if (!(p.equipment || []).includes('Bodyweight')) p.equipment = ['Bodyweight', ...(p.equipment || [])];
  if (!Array.isArray(inp.roster)) { inp.rosterStart = monday(today()); const wd = (inp.weekdays || [1, 3, 5]).map(Number); inp.roster = [...wd.map(d => d - 1), ...wd.map(d => d + 6)]; }
  inp.v = 2; return inp;
};
const recColor = (v: number) => (v >= 80 ? '#16a34a' : v >= 50 ? '#d97706' : '#dc2626');
const srcTxt = (it: PlanItem) => ({ history: `from your logged sets${it.e1rm ? ` (est. max ${it.e1rm} kg)` : ''}`, eased: 'eased back after a break', est: 'first-time estimate', mine: 'your choice' } as Record<string, string>)[it.src || ''] || '';

export function PlannerTab() {
  const { me, api, TH, act, refresh } = useData();
  const P = TH.PLANNER as Record<string, any>;
  const locked = !me!.modules.planner && me!.locked?.includes('planner');
  const q = useQuery(async a => {
    if (!me!.modules.planner) return null;
    const [saved, exs, hist] = await Promise.all([a.planner(), a.exercises(), a.plannerHistory()]);
    return { saved, exs: exs as Exercise[], sets: (hist.sets || []) as any[] };
  });
  const [tab, setTab] = useState<'today' | 'plan' | 'recovery' | 'settings'>('today');
  const [inp, setInp] = useState<Inputs | null>(null);
  const [prefs, setPrefs] = useState<Record<string, string>>({});
  const [fresh, setFresh] = useState<Record<string, string>>({});
  const [setup, setSetup] = useState(false);
  const [seed, setSeed] = useState(0);
  const [w, setW] = useState<Built | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!q.data) return;
    const s = q.data.saved;
    const i = migrate(s.inputs ? { ...defaults(), ...s.inputs, v: s.inputs.v || 1 } : defaults());
    if (!i.profiles?.length) i.profiles = defaults().profiles;
    i.profile = Math.min(+i.profile || 0, i.profiles.length - 1);
    setInp(i); setPrefs(s.prefs || {}); setFresh(s.fresh || {}); setSetup(!s.inputs); if (!s.inputs) setTab('settings');
  }, [q.data]);

  const needsClear = (i: Inputs) => P?.clearance.some((l: string) => i.limits.includes(l)) && !i.cleared;
  const ctx = useMemo(() => q.data ? { sets: q.data.sets, prefs, fresh, at: Date.now(), seed } : null, [q.data, prefs, fresh, seed]);
  useEffect(() => { if (inp && ctx && !setup && !needsClear(inp)) setW(P.build(q.data!.exs, inp, ctx)); else setW(null); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inp, ctx, setup]);
  const ahead = useMemo(() => {
    if (tab !== 'plan' || !inp || !ctx || needsClear(inp)) return null;
    const from = inp.rosterStart > today() ? inp.rosterStart : today();
    return P.ahead(q.data!.exs, inp, ctx, from, 14) as (Built & { date: string; rest: boolean })[];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, inp, ctx]);

  if (locked) {
    return (
      <Card>
        <Row style={{ justifyContent: 'space-between' }}><H3>Workouts that adapt every time you train</H3><Pill tone="hot">Premium</Pill></Row>
        <T small>• Tracks how recovered each muscle is and trains the fresh ones{'\n'}• Learns your strength from every set you log and sets the weight and reps{'\n'}• Uses the machines at your gym, works around injuries, and learns what you like</T>
        <Row style={{ justifyContent: 'flex-end' }}><Button label="Upgrade to Premium (test, no charge)" onPress={() => act(api.upgradeSolo(), 'Premium is on. Enjoy the AI planner.')} /></Row>
      </Card>
    );
  }
  if (!me!.modules.planner) return <T mut>The AI planner is switched off.</T>;
  if (!q.data || !inp) return <Loading />;
  const exs = q.data.exs;

  const persist = (i: Inputs, p = prefs, f = fresh, msg?: string) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { api.savePlannerSettings({ inputs: i, prefs: p, fresh: f }).catch(() => {}); }, 250);
    if (msg) refresh();
  };
  const change = (p: Partial<Inputs>) => { const i = { ...inp, ...p }; setInp(i); persist(i); };
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v]);
  const setProfile = (k: number, p: Partial<Profile>) => change({ profiles: inp.profiles.map((x, j) => (j === k ? { ...x, ...p } : x)) });

  const pref = (id: number, v: string) => {
    const np = { ...prefs }; if (!v || np[id] === v) delete np[id]; else np[id] = v;
    setPrefs(np); api.savePlannerSettings({ inputs: inp, prefs: np, fresh }).catch(() => {});
    if (v === 'exclude' && w) { const nw = { ...w, items: [...w.items] }, j = nw.items.findIndex(x => x.exercise_id === id); if (j >= 0 && !P.swap(exs, inp, { ...ctx, prefs: np }, nw, j)) nw.items.splice(j, 1); setW(nw); }
  };
  const start = async () => {
    if (!w) return;
    const r = await act(api.startPlanned({ title: `${w.title}${w.heavy ? ' (heavy)' : ' (lighter)'}`, items: w.items.map(it => ({ exercise_id: it.exercise_id, sets: it.sets, reps: it.reps, rest_sec: it.rest_sec, weight_kg: it.weight_kg ?? null, notes: (it.notes || []).join(' ') })) }));
    if (r) startWorkout((r as { workout_id: number }).workout_id, 0);
  };
  const saveAhead = async () => {
    if (!ahead) return;
    const g = P.goals[inp.goal];
    await act(api.savePlanner({ inputs: inp, start: ahead[0].date, weeks: 2, days: ahead.map(x => x.rest ? { rest: true } : { rest: false, title: x.title, items: x.items.map(it => ({ exercise_id: it.exercise_id, sets: it.sets, reps: it.reps, rest_sec: it.rest_sec, weight_kg: it.weight_kg ?? null, notes: (it.notes || []).join(' ') })) }) }), `Your next 2 weeks are on your calendar (${g.label})`);
  };

  const tabs: [typeof tab, string][] = [['today', 'Today'], ['plan', 'Next 2 weeks'], ['recovery', 'Recovery'], ['settings', 'Settings']];
  const isTrain = P.isTrain(inp, today());
  const rec: Record<string, number> = w ? w.rec : P.recovery(q.data.sets, Object.fromEntries(exs.map(e => [e.id, e])), Date.now(), fresh);

  return (
    <>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <Seg items={setup ? [['settings', 'Settings']] : tabs} value={tab} onChange={setTab} scroll />
      </Row>
      {!setup ? (
        <Row style={{ flexWrap: 'wrap' }}>
          <T small mut>Training at</T>
          {inp.profiles.map((p, k) => <Chip key={k} radio label={p.name} on={+inp.profile === k} onPress={() => change({ profile: k })} />)}
        </Row>
      ) : null}

      {tab === 'today' && !setup ? (needsClear(inp) ? (
        <Card><H3>One thing first</H3><T small>You told us about a condition where a doctor should OK exercise first. Tick &quot;A doctor has cleared me&quot; under Settings and your workouts appear here.</T>
          <Row style={{ justifyContent: 'flex-end' }}><Button small label="Open settings" onPress={() => setTab('settings')} /></Row></Card>
      ) : w ? (
        <>
          <Card accent={C.hot}>
            <Row style={{ flexWrap: 'wrap' }}><Pill tone={w.heavy ? 'hot' : 'plain'}>{w.heavy ? 'Heavy day' : 'Lighter day'}</Pill><Pill tone={isTrain ? 'ok' : 'plain'}>{isTrain ? 'Training day' : 'Rest day in your roster'}</Pill></Row>
            <H2 style={{ marginTop: 0 }}>Today: {w.title}</H2>
            <T small mut>{w.items.length} exercises · about {w.minutes} min · {P.goals[inp.goal].label}</T>
            {!isTrain ? <T small>Today is a rest day in your roster. Rest up, or train anyway: this workout only uses muscles that have recovered.</T> : null}
            {!w.items.length ? <T small style={{ color: '#b45309' }}>Nothing fits right now. Try a new workout or check your gym profile.</T> : null}
            <Row style={{ justifyContent: 'flex-end' }}><Button kind="ghost" small label="↻ New workout" onPress={() => setSeed(seed + 1)} /></Row>
          </Card>
          {w.items.map((it, j) => (
            <Card key={`${it.exercise_id}-${j}`}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}>
                  <T bold>{it.name}{it.max ? '  ·  Max effort' : ''}{it.finisher ? '  ·  Finisher' : ''}</T>
                  {it.why ? <T small mut>{it.why}</T> : null}
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ fontFamily: F.display, fontSize: 20, color: C.ink }}>{it.sets} × {it.reps}</Text>
                  {it.weight_kg != null ? (
                    <Row style={{ gap: 4 }}>
                      <TextInput defaultValue={String(it.weight_kg)} keyboardType="decimal-pad" accessibilityLabel={`Weight for ${it.name}`}
                        onEndEditing={e => { const v = e.nativeEvent.text; const nw = { ...w, items: w.items.map((x, k) => (k === j ? { ...x, weight_kg: v === '' ? null : +v, src: 'mine' } : x)) }; setW(nw); }}
                        style={{ borderWidth: 1, borderColor: C.line, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, minWidth: 60, textAlign: 'right', fontFamily: F.medium, color: C.ink }} />
                      <T small>kg{it.unit ? ` ${it.unit}` : ''}</T>
                    </Row>
                  ) : null}
                  {it.weight_kg != null ? <T small mut style={{ fontSize: 11 }}>{srcTxt(it)}</T> : null}
                </View>
              </Row>
              {it.notes?.filter(n => !/^Weight is/.test(n)).length ? <T small>{it.notes.filter(n => !/^Weight is/.test(n)).join(' ')}</T> : null}
              <Row style={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <Button kind="ghost" small label="Swap" onPress={() => { const nw = { ...w, items: [...w.items] }; if (!P.swap(exs, inp, ctx, nw, j)) refresh(); setW(nw); }} />
                {!it.finisher ? <>
                  <Button kind={prefs[it.exercise_id] === 'more' ? 'primary' : 'ghost'} small label="👍 More" onPress={() => pref(it.exercise_id, 'more')} />
                  <Button kind={prefs[it.exercise_id] === 'less' ? 'primary' : 'ghost'} small label="👎 Less" onPress={() => pref(it.exercise_id, 'less')} />
                  <Button kind="ghost" small label="Exclude" onPress={() => pref(it.exercise_id, 'exclude')} />
                </> : null}
                <Button kind="ghost" small label="Remove" onPress={() => setW({ ...w, items: w.items.filter((_, k) => k !== j) })} />
              </Row>
            </Card>
          ))}
          <Row style={{ justifyContent: 'flex-end' }}><Button label="Start workout" onPress={start} disabled={!w.items.length} /></Row>
          <Card>
            <H3>Recovery</H3>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {(P.muscles as string[]).map(m => <Pill key={m}>{`${m} ${rec[m]}%`}</Pill>)}
            </View>
          </Card>
        </>
      ) : <Loading />) : null}

      {tab === 'plan' && ahead ? (
        <>
          <Card>
            <H3>Your next 2 weeks</H3>
            <T small mut>From {fmtDay(ahead[0].date)}, following your roster. Each workout is planned as if you did the ones before it; today&apos;s workout always adapts to what you actually log.</T>
            <Row style={{ justifyContent: 'flex-end' }}><Button label="Put it on my calendar" onPress={saveAhead} /></Row>
          </Card>
          {ahead.map(d => d.rest ? (
            <Row key={d.date} style={{ paddingHorizontal: 4 }}><T small bold style={{ flex: 1 }}>{fmtLong(d.date)}</T><T small mut>Rest</T></Row>
          ) : (
            <Card key={d.date} accent="#15803d">
              <T small bold>{fmtLong(d.date)} · {d.title}</T>
              <T small mut>{d.heavy ? 'Heavy' : 'Lighter'} · {d.items.length} exercises</T>
              {d.items.map((it, k) => <Row key={k} style={{ justifyContent: 'space-between' }}><T small style={{ flex: 1 }}>{it.name}</T><T small mut>{it.sets} × {it.reps}{it.weight_kg != null ? ` · ${it.weight_kg} kg` : ''}</T></Row>)}
            </Card>
          ))}
        </>
      ) : null}

      {tab === 'recovery' ? (
        <>
          <Card>
            <H3>Muscle recovery</H3>
            <T small mut>Worked muscles need 1 to 5 days to recover, depending on how many hard sets they did. Fresh muscles get trained first. Feeling fine already? Mark a muscle fresh.</T>
            {(P.muscles as string[]).map(m => (
              <Row key={m}>
                <T small style={{ width: 86 }}>{m}</T>
                <View style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: C.soft, overflow: 'hidden' }}><View style={{ width: `${rec[m]}%`, height: '100%', backgroundColor: recColor(rec[m]) }} /></View>
                <T small bold style={{ width: 40, textAlign: 'right' }}>{rec[m]}%</T>
                {rec[m] < 100 ? <Button kind="ghost" small label="Fresh" onPress={() => { const nf = { ...fresh, [m]: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 19) }; setFresh(nf); persist(inp, prefs, nf); }} /> : <View style={{ width: 62 }} />}
              </Row>
            ))}
          </Card>
          <Card>
            <H3>Your exercise preferences</H3>
            {Object.keys(prefs).length ? Object.entries(prefs).map(([id, v]) => (
              <Row key={id} style={{ justifyContent: 'space-between' }}>
                <T small style={{ flex: 1 }}>{exs.find(e => e.id === +id)?.name || 'Exercise'}</T>
                <Pill tone={v === 'exclude' ? 'warn' : v === 'more' ? 'ok' : 'plain'}>{({ more: 'More often', less: 'Less often', exclude: 'Excluded' } as Record<string, string>)[v]}</Pill>
                <Button kind="ghost" small label="Reset" onPress={() => pref(+id, '')} />
              </Row>
            )) : <T small mut>Use 👍 More, 👎 Less and Exclude on any exercise in today&apos;s workout. Your choices show here.</T>}
          </Card>
        </>
      ) : null}

      {tab === 'settings' ? (
        <>
          {setup ? <Card><H3>Let&apos;s set you up</H3><T small mut>Everything here saves as you go. When you&apos;re done, tap &quot;Build my first workout&quot; at the bottom.</T></Card>
            : <T small mut>Changes save as you make them and your workout updates straight away.</T>}
          <Card>
            <H3>Goal</H3>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{Object.entries(P.goals as Record<string, { label: string }>).map(([k, g]) => <Chip key={k} radio label={g.label} on={inp.goal === k} onPress={() => change({ goal: k })} />)}</View>
            <T small bold>Experience</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{Object.entries(P.levels as Record<string, string>).map(([k, l]) => <Chip key={k} radio label={l} on={inp.level === k} onPress={() => change({ level: k })} />)}</View>
            <T small bold>Split</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{Object.entries(P.SPLITS as Record<string, [string]>).map(([k, [l]]) => <Chip key={k} radio label={l} on={inp.split === k} onPress={() => change({ split: k })} />)}</View>
            <T small bold>Workout length</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{Object.entries(P.perSession as Record<string, number>).map(([m, n]) => <Chip key={m} radio label={`${m} min (${n})`} on={+inp.minutes === +m} onPress={() => change({ minutes: +m })} />)}</View>
            <T small bold>Exercise variety</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{[['low', 'Low'], ['med', 'Medium'], ['high', 'High']].map(([k, l]) => <Chip key={k} radio label={l} on={inp.variety === k} onPress={() => change({ variety: k })} />)}</View>
            <Row style={{ flexWrap: 'wrap' }}>
              <Chip label="Warm-up sets" on={inp.warmup} onPress={() => change({ warmup: !inp.warmup })} />
              <Chip label="Cardio finisher" on={inp.cardio} onPress={() => change({ cardio: !inp.cardio })} />
            </Row>
          </Card>

          <Card>
            <H3>Schedule: your 2-week roster</H3>
            <T small mut>Pick the day your roster starts, then tick the days you usually train. It repeats every 2 weeks.</T>
            <DateStep label="Roster starts on" value={inp.rosterStart} onChange={d => change({ rosterStart: d })} />
            {[0, 1].map(wk => (
              <View key={wk} style={{ gap: 4 }}>
                <T small bold>Week {wk + 1}</T>
                <View style={{ flexDirection: 'row', gap: 4 }}>
                  {Array.from({ length: 7 }, (_, k) => { const s = wk * 7 + k, d = addDays(inp.rosterStart, s), on = inp.roster.includes(s);
                    return (
                      <DayCell key={s} day={'MTWTFSS'[dow(d) - 1]} date={+d.slice(8)} on={on} label={fmtDay(d)} onPress={() => change({ roster: toggle(inp.roster, s).sort((a, b) => a - b) })} />
                    ); })}
                </View>
              </View>
            ))}
            <T small mut>{inp.roster.length} training days every 2 weeks. You can still train on any day: the workout adapts.</T>
          </Card>

          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <H3>Gym profiles</H3>
              {inp.profiles.length < 4 ? <Button kind="ghost" small label="+ Add" onPress={() => change({ profiles: [...inp.profiles, { name: `Profile ${inp.profiles.length + 1}`, equipment: ['Bodyweight'], brands: [] }] })} /> : null}
            </Row>
            <T small mut>One for each place you train. The one you pick is used for today&apos;s workout.</T>
            {inp.profiles.map((p, k) => (
              <View key={k} style={{ gap: 8, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: +inp.profile === k ? C.hot : C.line, backgroundColor: +inp.profile === k ? C.hotBg : C.card }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Chip radio label="Use this profile" on={+inp.profile === k} onPress={() => change({ profile: k })} />
                  {inp.profiles.length > 1 ? <Button kind="ghost" small label="Delete" onPress={() => { const ps = inp.profiles.filter((_, j) => j !== k); change({ profiles: ps, profile: Math.max(0, Math.min(+inp.profile >= k && +inp.profile > 0 ? +inp.profile - 1 : +inp.profile, ps.length - 1)) }); }} /> : null}
                </Row>
                <Field label="Name" value={p.name} maxLength={30} onChangeText={v => setProfile(k, { name: v })} />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(P.equipment as [string, string][]).map(([v, l]) => <Chip key={v} label={l} on={p.equipment.includes(v)} onPress={() => setProfile(k, { equipment: toggle(p.equipment, v) })} />)}</View>
                <T small bold>Machine brands here <Text style={{ color: C.mut }}>(optional)</Text></T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(P.brands as [string, string, boolean][]).map(([, l, plate]) => <Chip key={l} label={`${l}${plate ? ' (plate-loaded)' : ''}`} on={p.brands.includes(l)} onPress={() => setProfile(k, { brands: toggle(p.brands, l) })} />)}</View>
              </View>
            ))}
          </Card>

          <Card>
            <H3>About you</H3>
            <Field label="Body weight (kg)" keyboardType="decimal-pad" value={String(inp.bodyweight || '')} onChangeText={v => change({ bodyweight: v })} placeholder="e.g. 75" />
            <T small bold>Sex <Text style={{ color: C.mut, fontFamily: F.body }}>(strength norms differ)</Text></T>
            <Row style={{ flexWrap: 'wrap' }}>{[['', 'Prefer not to say'], ['female', 'Female'], ['male', 'Male']].map(([k, l]) => <Chip key={k} radio label={l} on={inp.sex === k} onPress={() => change({ sex: k })} />)}</Row>
            <T small mut>Only used for first-time weight estimates. Once you log an exercise, your own sets take over.</T>
          </Card>

          <Card>
            <H3>Health</H3>
            <T small mut>Tick anything that applies. We leave out exercises that load that area.</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(P.limits as [string, string][]).map(([k, l]) => <Chip key={k} label={l} on={inp.limits.includes(k)} onPress={() => change({ limits: toggle(inp.limits, k) })} />)}</View>
            <Field label="Anything else" value={inp.other} maxLength={300} onChangeText={v => change({ other: v })} placeholder="e.g. Old rotator cuff injury on the left" />
            {(P.clearance as string[]).some(l => inp.limits.includes(l)) ? (
              <View style={{ gap: 4, padding: 10, borderRadius: 10, backgroundColor: C.warnBg }}>
                <Chip label="A doctor has cleared me to exercise" on={inp.cleared} onPress={() => change({ cleared: !inp.cleared })} />
                <T small>With pregnancy, high blood pressure or a heart condition, check with your doctor before starting any new exercise program.</T>
              </View>
            ) : null}
            {inp.limits.map(l => P.tips[l]).filter(Boolean).map((t: string, k: number) => <T key={k} small>• {t}</T>)}
            <T small mut>General guidance, not medical advice. Stop any exercise that causes pain.</T>
          </Card>
          {setup ? (
            <Row style={{ justifyContent: 'flex-end' }}>
              <Button label="Build my first workout" onPress={async () => { if (!inp.roster.length) return; await api.savePlannerSettings({ inputs: inp, prefs, fresh }); setSetup(false); setTab('today'); }} />
            </Row>
          ) : null}
        </>
      ) : null}
      {!setup ? <Button kind="plain" small label="See it on the calendar" onPress={() => router.push('/')} /> : null}
    </>
  );
}
// keep parse imported for date math helpers used by older Hermes builds
void parse;

/** One day in the 2-week roster: weekday letter over the date, filled orange when it's a training day. */
function DayCell({ day, date, on, label, onPress }: { day: string; date: number; on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${label}, ${on ? 'training day' : 'rest day'}`}
      style={({ pressed }) => ({ flex: 1, minWidth: 0, height: 58, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 2, borderWidth: 1, borderColor: on ? C.hot : C.line, backgroundColor: on ? C.hot : pressed ? C.soft : C.card })}>
      <Text numberOfLines={1} style={{ fontFamily: F.medium, fontSize: 12, color: on ? '#ffe2d6' : C.mut }}>{day}</Text>
      <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 16, color: on ? '#ffffff' : C.ink }}>{date}</Text>
    </Pressable>
  );
}
