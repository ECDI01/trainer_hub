import { useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';

import { energy } from '@/components/food-picker';
import { Button, Card, Chip, Empty, ErrorBox, Field, H2, H3, Loading, Pill, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { fmtDay } from '@/lib/dates';
import { C } from '@/lib/theme';

export function AdminOverview() {
  const q = useQuery(a => a.adminOverview());
  if (q.loading && !q.data) return <Loading />;
  if (!q.data) return <ErrorBox error={q.error ?? 'No data'} />;
  const o = q.data;
  const stat = (n: string | number, l: string) => <Card style={{ flexBasis: '30%', flexGrow: 1 }}><H3>{n}</H3><T small mut>{l}</T></Card>;
  const pend = Object.entries(o.pending as Record<string, number>).filter(([, n]) => n);
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {stat(o.trainers, 'trainers')}{stat(o.clients, 'clients')}{stat(o.solo, 'solo members')}
        {stat(o.sessions_30d, 'workouts, 30 days')}{stat(`A$${o.trainer_mrr}`, 'trainer fees a month')}{stat(`A$${o.solo_arr}`, 'solo fees a year')}
      </View>
      {pend.length ? <Card accent={C.hot}><H3>Waiting for you</H3><T small>{pend.map(([k, n]) => `${n} ${k}`).join(' · ')}</T><T small mut>See the Moderation tab.</T></Card> : null}
      <H2>New sign-ups</H2>
      <Card>{o.recent.map((u: { id: number; name: string; role: string; status: string; created: string }) => <Row key={u.id} style={{ justifyContent: 'space-between' }}><T small style={{ flex: 1 }}>{u.name} · {u.role}</T><T small mut>{u.status} · {fmtDay(u.created)}</T></Row>)}</Card>
    </>
  );
}

const PHASES: [string, string][] = [['try', '1. Try it on your phone (free)'], ['screens', '2. Build the main screens (free)'], ['testsite', '3. Connect to a free test website'], ['backend', '4. Website work for the apps (free)'], ['paid', '5. Paid accounts and going live'], ['after', '6. After launch']];
type Todo = { id: string; phase: string; who: 'you' | 'dev'; title: string; detail: string; done: boolean };

export function AppTodo() {
  const { act, TH } = useData();
  const q = useQuery(async a => ((await a.appTodo()) as Todo[] | null) ?? (TH.APP_TODO_DEFAULT() as Todo[]));
  const [hide, setHide] = useState(false);
  const [title, setTitle] = useState('');
  if (q.loading && !q.data) return <Loading />;
  const list = q.data ?? [];
  const save = (l: Todo[], msg?: string) => act(a => a.saveAppTodo(l), msg);
  const done = list.filter(x => x.done).length;
  return (
    <>
      <Card><T bold>{done} of {list.length} done</T><Chip label="Hide done" on={hide} onPress={() => setHide(!hide)} /></Card>
      {PHASES.map(([k, label]) => {
        const items = list.filter(x => x.phase === k && (!hide || !x.done));
        if (!items.length) return null;
        return (
          <Card key={k}>
            <H3>{label}</H3>
            {items.map(x => (
              <Pressable key={x.id} onPress={() => save(list.map(y => (y.id === x.id ? { ...y, done: !y.done } : y)))} accessibilityRole="checkbox" accessibilityState={{ checked: x.done }}
                onLongPress={() => Alert.alert('Delete this item?', x.title, [{ text: 'Keep', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => save(list.filter(y => y.id !== x.id), 'Deleted') }])}
                style={{ flexDirection: 'row', gap: 10, paddingVertical: 6 }}>
                <T style={{ color: x.done ? C.good : C.mut }}>{x.done ? '☑' : '☐'}</T>
                <View style={{ flex: 1 }}>
                  <T small bold style={x.done ? { textDecorationLine: 'line-through', color: C.mut } : undefined}>{x.title} <Pill tone={x.who === 'you' ? 'hot' : 'plain'}>{x.who === 'you' ? 'You' : 'Developer'}</Pill></T>
                  <T small mut>{x.detail}</T>
                </View>
              </Pressable>
            ))}
          </Card>
        );
      })}
      <Card>
        <H3>Add an item</H3>
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="What needs doing" value={title} onChangeText={setTitle} />
          <Button small label="Add" disabled={!title.trim()} onPress={() => save([...list, { id: 'u' + Date.now().toString(36), phase: 'after', who: 'you', title: title.trim(), detail: '', done: false }], 'Added').then(() => setTitle(''))} />
        </Row>
      </Card>
    </>
  );
}

export function Moderation() {
  const { me, act } = useData();
  const q = useQuery(a => a.moderation());
  if (q.loading && !q.data) return <Loading />;
  if (!q.data) return <ErrorBox error={q.error ?? 'No data'} />;
  const m = q.data;
  const mod = (type: string, id: number, action: string, msg: string) => act(a => a.moderate(type, id, action), msg);
  const two = (type: string, id: number) => (
    <Row>
      <Button small label="Approve" onPress={() => mod(type, id, 'approve', 'Approved')} />
      <Button small kind="ghost" label="Reject" onPress={() => mod(type, id, 'reject', 'Rejected')} />
    </Row>
  );
  const empty = !m.trainers.length && !m.exercises.length && !m.reports.filter((r: { status: string }) => r.status === 'open').length && !(m.recipes ?? []).length && !(m.foods ?? []).length;
  return (
    <>
      {empty && <Empty>All clear. Nothing to check.</Empty>}
      {m.trainers.length ? <H2>Trainers to approve</H2> : null}
      {m.trainers.map((u: { id: number; name: string; email: string; bio: string }) => <Card key={u.id}><T bold>{u.name}</T><T small mut>{u.email}</T><T small>{u.bio}</T>{two('trainer', u.id)}</Card>)}
      {m.exercises.length ? <H2>Exercises</H2> : null}
      {m.exercises.map((e: { id: number; name: string; muscle: string; equipment: string; author_name: string; instructions: string }) => <Card key={e.id}><T bold>{e.name}</T><T small mut>{e.muscle} · {e.equipment} · by {e.author_name}</T><T small>{e.instructions}</T>{two('exercise', e.id)}</Card>)}
      {(m.recipes ?? []).length ? <H2>Recipes for the library</H2> : null}
      {(m.recipes ?? []).map((r: { id: number; title: string; author_name: string; per: { kj: number; protein: number } }) => <Card key={r.id}><T bold>{r.title}</T><T small mut>by {r.author_name} · {energy(r.per.kj, me?.energy_unit)} a serve · P {r.per.protein} g</T>{two('recipe', r.id)}</Card>)}
      {(m.foods ?? []).length ? <H2>New foods</H2> : null}
      {(m.foods ?? []).map((f: { id: number; name: string; kj: number; barcode: string | null }) => <Card key={f.id}><T bold>{f.name}</T><T small mut>{f.kj} kJ per 100 g{f.barcode ? ` · ${f.barcode}` : ''}</T>{two('food', f.id)}</Card>)}
      {m.reports.some((r: { status: string }) => r.status === 'open') ? <H2>Reports</H2> : null}
      {m.reports.filter((r: { status: string }) => r.status === 'open').map((r: { id: number; type: string; target_name: string; reporter_name: string; reason: string; created: string }) => (
        <Card key={r.id}>
          <T bold>{r.type}: {r.target_name}</T>
          <T small mut>by {r.reporter_name} · {fmtDay(r.created)}</T>
          <T small>{r.reason}</T>
          <Row style={{ flexWrap: 'wrap' }}>
            <Button small label="Remove it" onPress={() => mod('report', r.id, 'remove', 'Removed')} />
            {r.type === 'user' ? <Button small kind="ghost" label="Suspend user" onPress={() => mod('report', r.id, 'suspend', 'Suspended')} /> : null}
            <Button small kind="ghost" label="Dismiss" onPress={() => mod('report', r.id, 'dismiss', 'Dismissed')} />
          </Row>
        </Card>
      ))}
    </>
  );
}

export function People() {
  const { act } = useData();
  const q = useQuery(a => a.users());
  const [s, setS] = useState('');
  if (q.loading && !q.data) return <Loading />;
  type U = { id: number; name: string; email: string; role: string; status: string; created: string };
  const list: U[] = (q.data ?? []).filter((u: U) => !s || (u.name + u.email).toLowerCase().includes(s.toLowerCase()));
  const menu = (u: U) => Alert.alert(u.name, `${u.role} · ${u.status}`, [
    ...['client', 'solo', 'trainer'].filter(r => r !== u.role).map(r => ({ text: `Make ${r}`, onPress: () => act(a => a.updateUser(u.id, { role: r }), 'Updated') })),
    { text: u.status === 'suspended' ? 'Reactivate' : 'Suspend', style: 'destructive' as const, onPress: () => act(a => a.updateUser(u.id, { status: u.status === 'suspended' ? 'active' : 'suspended' }), 'Updated') },
    { text: 'Close', style: 'cancel' as const },
  ]);
  return (
    <>
      <Field label="Search people" value={s} onChangeText={setS} />
      <Card>
        {list.map(u => (
          <Pressable key={u.id} onPress={() => menu(u)} accessibilityRole="button" style={{ paddingVertical: 6 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}><T small bold>{u.name}</T><T small mut>{u.email}</T></View>
              <Pill tone={u.status === 'active' ? 'plain' : 'warn'}>{u.role}{u.status !== 'active' ? ` · ${u.status}` : ''}</Pill>
            </Row>
          </Pressable>
        ))}
      </Card>
    </>
  );
}

type Mod = { key: string; area: string; name: string; desc: string; core: boolean; built: boolean };

export function ModuleSettings() {
  const { act, TH } = useData();
  const q = useQuery(async a => ({ m: await a.modules(), b: await a.billingSettings() }));
  if (q.loading && !q.data) return <Loading />;
  if (!q.data) return <ErrorBox error={q.error ?? 'No data'} />;
  const sw: Record<string, boolean> = q.data.m.switches;
  const premium: string[] = q.data.b.premium ?? [];
  const mods: Mod[] = TH.MODULES;
  const areas = [...new Set(mods.map(m => m.area))];
  return (
    <>
      <T small mut>Switch features on or off for everyone. The website and the app follow the same switches.</T>
      {areas.map(area => (
        <Card key={area}>
          <H3>{area}</H3>
          {mods.filter(m => m.area === area).map(m => (
            <Row key={m.key} style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
              <View style={{ flex: 1 }}>
                <T small bold>{m.name}{premium.includes(m.key) ? <T small style={{ color: C.hot }}> · Premium</T> : null}</T>
                <T small mut>{m.desc}</T>
              </View>
              {m.core ? <Pill>Always on</Pill> : <Switch value={!!sw[m.key]} onValueChange={v => act(a => a.saveModules({ ...sw, [m.key]: v }), `${m.name} ${v ? 'on' : 'off'}`)} trackColor={{ true: C.hot, false: C.line }} thumbColor="#ffffff" accessibilityLabel={m.name} />}
            </Row>
          ))}
        </Card>
      ))}
      <Card>
        <H3>Prices</H3>
        <T small>Trainers: first {q.data.b.free_clients} clients free, then A${q.data.b.price_per_client} per client a month</T>
        <T small>Solo members: A${q.data.b.solo_annual_price} a year</T>
        <T small>Gym listings: A${q.data.b.gym_price} a year</T>
        <T small mut>Stripe keys and prices are set on the website.</T>
      </Card>
    </>
  );
}
