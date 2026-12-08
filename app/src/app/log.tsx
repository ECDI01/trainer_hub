import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text, TextInput } from '@/components/text';

import { Button, Card, H3, Loading, Row, T } from '@/components/ui';
import { useData } from '@/lib/data';
import { C, F } from '@/lib/theme';
import type { Workout } from '@/lib/types';

type SetRow = { kg: string; reps: string; done: boolean };
type LogItem = { exercise_id: number; name: string; target: string; last: string; notes?: string; rest: number; sets: SetRow[] };

/** The live set logger: the same flow as the website's "Start workout". */
export default function Logger() {
  const { id, add } = useLocalSearchParams<{ id: string; add?: string }>();
  const { api, act } = useData();
  const [title, setTitle] = useState('Workout');
  const [items, setItems] = useState<LogItem[] | null>(null);
  const [rest, setRest] = useState(0);

  useEffect(() => {
    (async () => {
      const prog = add !== undefined, inc = +(add || 0);
      const w = ((await api.workouts()) as Workout[]).find(x => x.id === +id);
      if (!w) { setItems([]); return; }
      setTitle(w.title);
      setItems(await Promise.all(w.items.map(async it => {
        const last = (await api.lastSets(it.exercise_id)) as { kg: number; reps: number }[];
        const planned = it.weight_kg ? it.weight_kg + (prog ? inc : 0) : null;
        return {
          exercise_id: it.exercise_id, name: it.exercise_name, notes: it.notes, rest: it.rest_sec || 90,
          target: `${it.sets} × ${it.reps}${planned ? ` @ ${planned} kg` : ''}${prog && inc && it.weight_kg ? ` (+${inc} kg this week)` : ''}`,
          last: last.length ? last.map(s => `${s.kg}×${s.reps}`).join(', ') : '',
          sets: Array.from({ length: it.sets }, (_, j) => ({ reps: String((last[j] || {}).reps || parseInt(it.reps, 10) || ''), kg: String(prog && planned ? planned : (last[j] || {}).kg ?? it.weight_kg ?? ''), done: false })),
        };
      })));
    })();
  }, [api, id, add]);

  useEffect(() => {
    if (rest <= 0) return;
    const t = setTimeout(() => setRest(r => r - 1), 1000);
    return () => clearTimeout(t);
  }, [rest]);

  if (!items) return <Loading />;
  if (!items.length) return <View style={{ padding: 16 }}><T>That workout could not be found.</T></View>;
  const all = items.flatMap(i => i.sets), ticked = all.filter(r => r.done).length;
  const patch = (i: number, j: number, p: Partial<SetRow>) => setItems(prev => prev!.map((it, a) => (a !== i ? it : { ...it, sets: it.sets.map((x, b) => (b !== j ? x : { ...x, ...p })) })));
  const tick = (i: number, j: number) => { const was = items[i].sets[j].done; patch(i, j, { done: !was }); if (!was) setRest(items[i].rest); };
  const addSet = (i: number) => setItems(prev => prev!.map((it, a) => (a !== i ? it : { ...it, sets: [...it.sets, { ...(it.sets[it.sets.length - 1] || { kg: '', reps: '' }), done: false }] })));

  const finish = async () => {
    const sets = items.flatMap(it => it.sets.filter(r => r.done).map(r => ({ exercise_id: it.exercise_id, reps: +r.reps || 0, weight_kg: +r.kg || 0 })));
    if (!sets.length) return Alert.alert('Tick at least one set', 'Tap the circle next to each set as you finish it.');
    const r = await act(api.logSession({ workout_id: +id, sets }), (x: { sets: number; volume: number; pbs: { name: string; e1rm: number }[] }) =>
      `Workout saved: ${x.sets} sets, ${x.volume.toLocaleString('en-AU')} kg lifted.${x.pbs.length ? ` New PB: ${x.pbs.map(p => `${p.name} ${p.e1rm} kg`).join(', ')}` : ''}`);
    if (r) router.back();
  };

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title }} />
      <ScrollView style={{ flex: 1, width: '100%' }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 130 }} keyboardShouldPersistTaps="handled">
        <T small mut>{ticked} of {all.length} sets done</T>
        {items.map((it, i) => (
          <Card key={i} accent={C.hot}>
            <H3>{it.name}</H3>
            <T small mut>Target {it.target}{it.last ? ` · last time ${it.last}` : ''}</T>
            {it.notes ? <T small>{it.notes}</T> : null}
            <Row style={{ marginTop: 4 }}>
              <Text style={[st.col, { flex: 0, width: 34 }]}>Set</Text><Text style={st.col}>kg</Text><Text style={st.col}>Reps</Text><View style={{ width: 44 }} />
            </Row>
            {it.sets.map((r, j) => (
              <Row key={j}>
                <Text style={st.setNo}>{j + 1}</Text>
                <TextInput style={st.input} keyboardType="decimal-pad" value={r.kg} onChangeText={v => patch(i, j, { kg: v })} placeholder="–" accessibilityLabel={`${it.name} set ${j + 1} kg`} />
                <TextInput style={st.input} keyboardType="number-pad" value={r.reps} onChangeText={v => patch(i, j, { reps: v })} accessibilityLabel={`${it.name} set ${j + 1} reps`} />
                <Pressable onPress={() => tick(i, j)} accessibilityRole="checkbox" accessibilityState={{ checked: r.done }} accessibilityLabel={`Set ${j + 1} done`} style={[st.tick, r.done && st.ticked]}>
                  <Text style={{ color: r.done ? '#fff' : C.mut, fontFamily: F.bold }}>✓</Text>
                </Pressable>
              </Row>
            ))}
            <Row style={{ justifyContent: 'flex-end' }}><Button kind="ghost" small label="+ Add set" onPress={() => addSet(i)} /></Row>
          </Card>
        ))}
      </ScrollView>
      <View style={st.bar}>
        {rest > 0 ? (
          <Pressable onPress={() => setRest(0)} style={{ flex: 1 }} accessibilityLabel="Skip rest">
            <T bold style={{ color: '#fff' }}>Rest {Math.floor(rest / 60)}:{String(rest % 60).padStart(2, '0')}</T>
            <T small style={{ color: '#c9ccd4' }}>Tap to skip</T>
          </Pressable>
        ) : <T small style={{ color: '#c9ccd4', flex: 1 }}>Tick each set as you finish it.</T>}
        <Button label="Finish" onPress={finish} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  col: { flex: 1, flexBasis: 0, fontFamily: F.semi, fontSize: 12, color: C.mut },
  setNo: { width: 34, fontFamily: F.semi, color: C.mut },
  input: { flex: 1, flexBasis: 0, minWidth: 0, width: 0, borderWidth: 1, borderColor: C.line, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontFamily: F.medium, fontSize: 16, color: C.ink, backgroundColor: '#fff' },
  tick: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  ticked: { backgroundColor: C.good, borderColor: C.good },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.side, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 28 },
});
