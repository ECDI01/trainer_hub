import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { LineChart } from '@/components/chart';
import { Button, Card, Chip, DateStep, Empty, Field, H2, H3, Loading, Row, Seg, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { fmtDay, today } from '@/lib/dates';
import type { Program, Workout } from '@/lib/types';
import { ChartsTab } from '@/screens/progress/charts';
import { CalendarTab } from '@/screens/train/calendar';

type Key = 'overview' | 'plan' | 'progress' | 'habits';

/** A trainer's view of one client. */
export default function ClientDetail() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const uid = +id;
  const [tab, setTab] = useState<Key>('overview');
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: name ?? 'Client' }} />
      <Seg scroll items={[['overview', 'Overview'], ['plan', 'Training plan'], ['progress', 'Progress'], ['habits', 'Habits']]} value={tab} onChange={setTab} />
      {tab === 'overview' && <Overview uid={uid} />}
      {tab === 'plan' && <Plan uid={uid} />}
      {tab === 'progress' && <ChartsTab uid={uid} />}
      {tab === 'habits' && <Habits uid={uid} />}
    </ScrollView>
  );
}

function Overview({ uid }: { uid: number }) {
  const { me } = useData();
  const q = useQuery(async a => ({
    p: await a.person(uid),
    s: await a.sessions(uid, 5),
    w: me!.modules.weight_loss ? await a.weighins(uid, '3m').catch(() => null) : null,
  }), [uid]);
  if (q.loading && !q.data) return <Loading />;
  if (!q.data) return <Empty>{q.error ?? 'Not found'}</Empty>;
  const { p, s, w } = q.data;
  return (
    <>
      <Card>
        <H3>{p.name}</H3>
        <T small mut>{p.email} · client since {fmtDay(p.created)}</T>
        {p.bio ? <T>{p.bio}</T> : null}
        <Row style={{ flexWrap: 'wrap' }}>
          {me!.modules.chat ? <Button small label="Message" onPress={() => router.push({ pathname: '/chat/[id]', params: { id: uid, name: p.name } })} /> : null}
          <Button small kind="ghost" label="New workout for them" onPress={() => router.push({ pathname: '/builder', params: { assign: uid } })} />
        </Row>
      </Card>
      {w && w.entries?.length ? (
        <Card>
          <H3>Weight</H3>
          <T small mut>{w.current} kg now · {w.change > 0 ? '+' : ''}{w.change} kg since start{w.goal ? ` · goal ${w.goal} kg` : ''}</T>
          <LineChart points={w.entries.map((e: { date: string; trend: number }) => ({ date: e.date, y: e.trend }))} goal={w.goal} height={150} unit=" kg" />
        </Card>
      ) : null}
      <H2>Recent workouts</H2>
      <Card>
        {s.length ? s.map((x: { id: number; date: string; workout: string; set_count: number; volume: number }) => (
          <Row key={x.id} style={{ justifyContent: 'space-between' }}><T small style={{ flex: 1 }}>{fmtDay(x.date.slice(0, 10))} · {x.workout}</T><T small mut>{x.set_count} sets · {Math.round(x.volume).toLocaleString('en-AU')} kg</T></Row>
        )) : <T small mut>Nothing logged yet.</T>}
      </Card>
    </>
  );
}

function Plan({ uid }: { uid: number }) {
  const { act } = useData();
  const q = useQuery(async a => ({ w: (await a.workouts()) as Workout[], p: ((await a.programs()) as (Program & { mine: boolean })[]).filter(x => x.mine) }), [uid]);
  const [pid, setPid] = useState<number | null>(null);
  const [start, setStart] = useState(today());
  if (q.loading && !q.data) return <Loading />;
  const mine = (q.data?.w ?? []).filter(w => (w.assigned_to as unknown as number[] | undefined)?.includes(uid));
  return (
    <>
      <Card>
        <H3>Put a program on their calendar</H3>
        {(q.data?.p ?? []).length ? (
          <>
            <Row style={{ flexWrap: 'wrap' }}>{q.data!.p.map(p => <Chip key={p.id} radio label={p.title} on={pid === p.id} onPress={() => setPid(p.id)} />)}</Row>
            <DateStep value={start} onChange={setStart} label="Start" />
            <Button label="Schedule" disabled={!pid} onPress={() => act(a => a.schedule(pid, start, uid), 'Scheduled. It shows on their calendar in red.')} />
          </>
        ) : <T small mut>Create a program first (Training tab, Programs).</T>}
      </Card>
      <H2>Their calendar</H2>
      <CalendarTab uid={uid} />
      <H2>Workouts assigned</H2>
      {mine.length ? mine.map(w => (
        <Card key={w.id}>
          <Row style={{ justifyContent: 'space-between' }}><T bold style={{ flex: 1 }}>{w.title}</T><Button small kind="ghost" label="Edit" onPress={() => router.push({ pathname: '/builder', params: { id: w.id } })} /></Row>
          <T small mut>{w.items.map(i => i.exercise_name).join(', ')}</T>
        </Card>
      )) : <Empty>No workouts assigned yet.</Empty>}
      <Button kind="ghost" label="+ New workout for them" onPress={() => router.push({ pathname: '/builder', params: { assign: uid } })} />
    </>
  );
}

function Habits({ uid }: { uid: number }) {
  const { act } = useData();
  const q = useQuery(a => a.habits(uid), [uid]);
  const [title, setTitle] = useState('');
  if (q.loading && !q.data) return <Loading />;
  if (!q.data) return <Empty>{q.error ?? 'Habits are off.'}</Empty>;
  return (
    <>
      {q.data.habits.map((h: { id: number; title: string; streak: number; rate_30: number; week: boolean[] }) => (
        <Card key={h.id}>
          <Row style={{ justifyContent: 'space-between' }}><T bold style={{ flex: 1 }}>{h.title}</T><T small>🔥 {h.streak} · {h.rate_30}%</T></Row>
          <Row>{h.week.map((d, i) => <View key={i} style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: d ? '#127a3e' : '#f0f1f4' }} />)}</Row>
        </Card>
      ))}
      <Card>
        <H3>Give them a habit</H3>
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="Habit" value={title} onChangeText={setTitle} placeholder="e.g. Protein at every meal" />
          <Button small label="Add" disabled={!title.trim()} onPress={() => act(a => a.addHabit({ title, user_id: uid }), 'Habit added').then(r => r && setTitle(''))} />
        </Row>
      </Card>
    </>
  );
}
