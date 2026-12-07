import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Button, Card, Chip, Field, H3, Loading, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { C } from '@/lib/theme';
import type { Exercise, Workout } from '@/lib/types';

type Item = { exercise_id: number; name: string; sets: string; reps: string; weight_kg: string; rest_sec: string; notes: string };

/** Build or edit a workout. Trainers can also hand it to clients. */
export default function Builder() {
  const { id, assign } = useLocalSearchParams<{ id?: string; assign?: string }>();
  const { me, act, api } = useData();
  const q = useQuery(async a => ({
    exs: ((await a.exercises()) as Exercise[]).filter(e => e.status === 'approved'),
    w: id ? ((await a.workouts()) as Workout[]).find(x => x.id === +id) || null : null,
    clients: me!.role === 'trainer' ? ((await a.clients()) as { id: number; name: string }[]) : [],
  }), [id]);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [assigned, setAssigned] = useState<number[]>(assign ? [+assign] : []);
  const [search, setSearch] = useState('');
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    const w = q.data?.w;
    if (!w) return;
    setTitle(w.title); setNotes(w.notes || ''); setAssigned(w.assigned_to || []);
    setItems(w.items.map(i => ({ exercise_id: i.exercise_id, name: i.exercise_name, sets: String(i.sets), reps: i.reps, weight_kg: i.weight_kg == null ? '' : String(i.weight_kg), rest_sec: String(i.rest_sec || 90), notes: i.notes || '' })));
  }, [q.data?.w]);

  const found = useMemo(() => (q.data?.exs || []).filter(e => !search || `${e.name} ${e.muscle} ${e.equipment}`.toLowerCase().includes(search.toLowerCase())).slice(0, 30), [q.data, search]);
  if (!q.data) return <Loading />;
  const patch = (i: number, p: Partial<Item>) => setItems(prev => prev.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const move = (i: number, d: number) => setItems(prev => { const n = [...prev], j = i + d; if (j < 0 || j >= n.length) return prev; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const save = async () => {
    const r = await act(api.saveWorkout({ id: id ? +id : undefined, title: title.trim(), notes, assigned_to: assigned, items: items.map(i => ({ ...i, sets: +i.sets || 3, rest_sec: +i.rest_sec || 0 })) }), 'Workout saved');
    if (r) router.back();
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: id ? 'Edit workout' : 'New workout' }} />
      <Field label="Name" value={title} onChangeText={setTitle} placeholder="e.g. Push day" />
      <Field label="Notes" hint="(optional)" value={notes} onChangeText={setNotes} multiline />
      {items.map((it, i) => (
        <Card key={i} accent={C.hot}>
          <Row style={{ justifyContent: 'space-between' }}>
            <H3 style={{ flex: 1 }}>{it.name}</H3>
            <Button kind="plain" small label="↑" onPress={() => move(i, -1)} />
            <Button kind="plain" small label="↓" onPress={() => move(i, 1)} />
            <Button kind="plain" small label="✕" onPress={() => setItems(items.filter((_, j) => j !== i))} />
          </Row>
          <Row style={{ alignItems: 'flex-start' }}>
            <Field label="Sets" value={it.sets} onChangeText={v => patch(i, { sets: v })} keyboardType="number-pad" />
            <Field label="Reps" value={it.reps} onChangeText={v => patch(i, { reps: v })} />
            <Field label="kg" value={it.weight_kg} onChangeText={v => patch(i, { weight_kg: v })} keyboardType="decimal-pad" />
            <Field label="Rest s" value={it.rest_sec} onChangeText={v => patch(i, { rest_sec: v })} keyboardType="number-pad" />
          </Row>
          <Field label="Notes" value={it.notes} onChangeText={v => patch(i, { notes: v })} placeholder="e.g. slow on the way down" />
        </Card>
      ))}
      {picking ? (
        <Card>
          <Field label="Find an exercise" value={search} onChangeText={setSearch} placeholder="Name, muscle or equipment" autoFocus />
          {found.map(e => (
            <Pressable key={e.id} accessibilityRole="button" onPress={() => { setItems([...items, { exercise_id: e.id, name: e.name, sets: '3', reps: '10', weight_kg: '', rest_sec: '90', notes: '' }]); setPicking(false); setSearch(''); }}
              style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line }}>
              <T>{e.name}</T><T small mut>{e.muscle} · {e.equipment}</T>
            </Pressable>
          ))}
          <Button kind="ghost" small label="Close" onPress={() => setPicking(false)} />
        </Card>
      ) : <Button kind="ghost" label="+ Add exercise" onPress={() => setPicking(true)} />}
      {q.data.clients.length ? (
        <Card>
          <H3>Give it to clients</H3>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {q.data.clients.map(c => <Chip key={c.id} label={c.name} on={assigned.includes(c.id)} onPress={() => setAssigned(assigned.includes(c.id) ? assigned.filter(x => x !== c.id) : [...assigned, c.id])} />)}
          </View>
        </Card>
      ) : null}
      <Row style={{ justifyContent: 'flex-end' }}><Button label="Save workout" onPress={save} disabled={!title.trim() || !items.length} /></Row>
    </ScrollView>
  );
}
