import { useState } from 'react';
import { Pressable } from 'react-native';

import { LineChart } from '@/components/chart';
import { Button, Card, DateStep, ErrorBox, Field, H2, H3, Loading, Row, Seg, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { fmtDay, today } from '@/lib/dates';
import { C } from '@/lib/theme';

type W = { entries: { id: number; date: string; kg: number; trend: number }[]; current: number | null; trend: number | null; start: number | null; change: number | null; rate: number | null; goal: number | null; goal_date: string | null; eta: string | null };
const signed = (n: number | null, u = ' kg') => (n == null ? '–' : `${n > 0 ? '+' : ''}${Math.round(n * 10) / 10}${u}`);

export function WeightTab() {
  const { act, me } = useData();
  const [range, setRange] = useState<'1m' | '3m' | '6m' | 'all'>('3m');
  const q = useQuery(a => a.weighins(me!.id, range) as Promise<W>, [range]);
  const [kg, setKg] = useState('');
  const [date, setDate] = useState(today());
  const [goalKg, setGoalKg] = useState<string | null>(null);
  const [editGoal, setEditGoal] = useState(false);

  if (q.loading) return <Loading />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'No data'} />;
  const w = q.data;
  return (
    <>
      <Row style={{ gap: 8 }}>
        <Card style={{ flex: 1 }}><T small mut>Now</T><H3>{w.current ?? '–'} kg</H3></Card>
        <Card style={{ flex: 1 }}><T small mut>Change</T><H3 style={{ color: (w.change ?? 0) <= 0 ? C.good : C.ink }}>{signed(w.change)}</H3></Card>
        <Card style={{ flex: 1 }}><T small mut>Per week</T><H3>{signed(w.rate)}</H3></Card>
      </Row>
      <Card>
        <Seg items={[['1m', '1 mo'], ['3m', '3 mo'], ['6m', '6 mo'], ['all', 'All']]} value={range} onChange={setRange} />
        <LineChart points={w.entries.map(e => ({ date: e.date, y: e.trend }))} second={{ points: w.entries.map(e => ({ date: e.date, y: e.kg })), color: '#9aa0aa' }} goal={w.goal} unit=" kg" />
        <T small mut>Orange is your trend line, grey is each weigh-in{w.goal ? ', green dashes are your goal' : ''}.</T>
      </Card>

      <Card>
        <H3>Log a weigh-in</H3>
        <DateStep value={date} onChange={setDate} />
        <Row>
          <Field label="Weight (kg)" value={kg} onChangeText={setKg} keyboardType="decimal-pad" placeholder={w.current ? String(w.current) : '70.0'} />
        </Row>
        <Button label="Save weigh-in" onPress={() => act(api => api.addWeighin(kg, date), 'Weigh-in saved').then(r => r && setKg(''))} disabled={!kg} />
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <H3>Goal</H3>
          <Pressable onPress={() => { setEditGoal(!editGoal); setGoalKg(w.goal ? String(w.goal) : ''); }} accessibilityRole="button"><T small style={{ color: C.hot }}>{editGoal ? 'Close' : 'Change'}</T></Pressable>
        </Row>
        {w.goal ? <T small>{w.goal} kg{w.goal_date ? ` by ${fmtDay(w.goal_date)}` : ''}{w.eta ? `. At this rate you get there around ${fmtDay(w.eta)}.` : '.'}</T> : <T small mut>No goal set yet.</T>}
        {editGoal && (
          <>
            <Field label="Goal weight (kg)" value={goalKg ?? ''} onChangeText={setGoalKg} keyboardType="decimal-pad" />
            <Button small label="Save goal" onPress={() => act(api => api.updateMe({ goal_weight_kg: goalKg ?? '', goal_date: w.goal_date }), 'Goal saved').then(() => setEditGoal(false))} />
          </>
        )}
      </Card>

      <H2>History</H2>
      <Card>
        {[...w.entries].reverse().slice(0, 15).map(e => (
          <Row key={e.id} style={{ justifyContent: 'space-between' }}><T small>{fmtDay(e.date)}</T><T small>{e.kg} kg <T small mut>trend {Math.round(e.trend * 10) / 10}</T></T></Row>
        ))}
      </Card>
    </>
  );
}
