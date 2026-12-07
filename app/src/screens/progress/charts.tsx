import { useState } from 'react';
import { View } from 'react-native';

import { LineChart } from '@/components/chart';
import { Card, Chip, Empty, ErrorBox, H2, H3, Loading, Row, Seg, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { fmtDay } from '@/lib/dates';

type Range = '1m' | '3m' | '6m' | '1y' | 'all';
type Metric = 'e1rm' | 'top_weight' | 'volume' | 'reps';
const METRIC: [Metric, string][] = [['e1rm', 'Est. 1RM'], ['top_weight', 'Top weight'], ['volume', 'Volume'], ['reps', 'Reps']];

/** Per-exercise progress charts, PBs and workout history (the website's "Charts" tab). */
export function ChartsTab({ uid }: { uid?: number }) {
  const { me } = useData();
  const who = uid ?? me!.id;
  const list = useQuery(a => a.progressList(who), [who]);
  const bests = useQuery(a => a.bests(who), [who]);
  const hist = useQuery(a => a.sessions(who, 10), [who]);
  const [ex, setEx] = useState<number | null>(null);
  const [range, setRange] = useState<Range>('3m');
  const [metric, setMetric] = useState<Metric>('e1rm');
  const cur = ex ?? list.data?.[0]?.exercise_id ?? 0;
  const ser = useQuery(a => (cur ? a.series(who, cur, range) : Promise.resolve(null)), [who, cur, range]);

  if (list.loading) return <Loading />;
  if (list.error) return <ErrorBox error={list.error} />;
  if (!list.data?.length) return <Empty>Log a workout and your progress charts show up here.</Empty>;
  const pts = (ser.data?.points ?? []).map((p: Record<string, number> & { date: string }) => ({ date: p.date, y: +p[metric] || 0 }));
  const unit = metric === 'reps' ? ' reps' : ' kg';
  return (
    <>
      <Card>
        <H3>Exercise</H3>
        <Row style={{ flexWrap: 'wrap' }}>
          {list.data.map((e: { exercise_id: number; name: string }) => <Chip key={e.exercise_id} radio label={e.name} on={e.exercise_id === cur} onPress={() => setEx(e.exercise_id)} />)}
        </Row>
      </Card>
      <Card>
        <H3>{ser.data?.name ?? ''}</H3>
        <Seg items={METRIC} value={metric} onChange={setMetric} />
        <Seg items={[['1m', '1 mo'], ['3m', '3 mo'], ['6m', '6 mo'], ['1y', '1 yr'], ['all', 'All']]} value={range} onChange={setRange} />
        <LineChart points={pts} unit={unit} />
        {ser.data?.best ? (
          <Row style={{ flexWrap: 'wrap', gap: 14 }}>
            <T small><T small bold>{ser.data.best.top_weight} kg</T> top weight</T>
            <T small><T small bold>{ser.data.best.e1rm} kg</T> est. 1RM</T>
            <T small><T small bold>{ser.data.best.most_reps}</T> most reps</T>
          </Row>
        ) : null}
      </Card>

      <H2>Personal bests</H2>
      <Card>
        {(bests.data ?? []).map((b: { exercise_id: number; name: string; top_weight: number; e1rm: number; e1rm_date: string }) => (
          <Row key={b.exercise_id} style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}><T small bold>{b.name}</T><T small mut>{fmtDay(b.e1rm_date)}</T></View>
            <T small>{b.top_weight} kg · 1RM {b.e1rm} kg</T>
          </Row>
        ))}
      </Card>

      <H2>Recent workouts</H2>
      <Card>
        {(hist.data ?? []).map((s: { id: number; date: string; workout: string; set_count: number; volume: number }) => (
          <Row key={s.id} style={{ justifyContent: 'space-between' }}>
            <T small style={{ flex: 1 }}>{fmtDay(s.date.slice(0, 10))} · {s.workout}</T>
            <T small mut>{s.set_count} sets · {Math.round(s.volume).toLocaleString('en-AU')} kg</T>
          </Row>
        ))}
      </Card>
    </>
  );
}
