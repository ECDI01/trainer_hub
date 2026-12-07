import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Card, H3, Row, T } from '@/components/ui';
import { entries, entryColor } from '@/lib/demo';
import { addDays, today } from '@/lib/dates';
import { useStore } from '@/lib/store';
import { C, F } from '@/lib/theme';

type SetRow = { kg: string; reps: string; done: boolean };
const REST = 90;

export default function Logger() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const { user, data, finish } = useStore();
  const date = String(key).split(':')[1] || today();
  const e = useMemo(() => entries(user.id, data, addDays(date, -1), addDays(date, 1)).find(x => x.key === key), [user.id, data, date, key]);
  const [rows, setRows] = useState<SetRow[][]>(() =>
    (e?.workout.items ?? []).map(it => Array.from({ length: it.sets }, () => ({ kg: it.kg != null ? String(it.kg) : '', reps: String(parseInt(it.reps, 10) || ''), done: false }))));
  const [rest, setRest] = useState(0);

  useEffect(() => {
    if (rest <= 0) return;
    const id = setTimeout(() => setRest(r => r - 1), 1000);
    return () => clearTimeout(id);
  }, [rest]);

  if (!e) return <View style={{ padding: 16 }}><T>That workout could not be found.</T></View>;
  const ticked = rows.flat().filter(r => r.done).length, total = rows.flat().length;
  const set = (i: number, j: number, patch: Partial<SetRow>) => setRows(prev => prev.map((r, a) => (a !== i ? r : r.map((x, b) => (b !== j ? x : { ...x, ...patch })))));
  const tick = (i: number, j: number) => { const was = rows[i][j].done; set(i, j, { done: !was }); if (!was) setRest(REST); };

  const done = () => {
    const sets = e.workout.items.flatMap((it, i) => rows[i].filter(r => r.done).map(r => ({ exercise: it.exercise, kg: +r.kg || 0, reps: +r.reps || 0 })));
    if (!sets.length) return Alert.alert('Tick at least one set', 'Tap the circle next to each set as you finish it.');
    const volume = sets.reduce((a, x) => a + x.kg * x.reps, 0);
    finish({ key: e.key, date: e.date, title: e.workout.title, sets, volume });
    Alert.alert('Workout saved', `${sets.length} sets, ${Math.round(volume).toLocaleString('en-AU')} kg lifted.`);
    router.back();
  };

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: e.workout.title }} />
      <ScrollView style={{ flex: 1, width: '100%' }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 120 }}>
        <T small mut>{ticked} of {total} sets done</T>
        {e.workout.items.map((it, i) => (
          <Card key={it.exercise} accent={entryColor(e)}>
            <H3>{it.exercise}</H3>
            <T small mut>{it.muscle} · {it.sets} × {it.reps}{it.note ? ` · ${it.note}` : ''}</T>
            <Row style={{ marginTop: 4 }}>
              <Text style={[st.col, { width: 34 }]}>Set</Text><Text style={st.col}>kg</Text><Text style={st.col}>Reps</Text><View style={{ width: 40 }} />
            </Row>
            {rows[i].map((r, j) => (
              <Row key={j}>
                <Text style={[st.setNo]}>{j + 1}</Text>
                <TextInput style={st.input} keyboardType="decimal-pad" value={r.kg} onChangeText={v => set(i, j, { kg: v })} placeholder="–" accessibilityLabel={`${it.exercise} set ${j + 1} kg`} />
                <TextInput style={st.input} keyboardType="number-pad" value={r.reps} onChangeText={v => set(i, j, { reps: v })} accessibilityLabel={`${it.exercise} set ${j + 1} reps`} />
                <Pressable onPress={() => tick(i, j)} accessibilityRole="checkbox" accessibilityState={{ checked: r.done }} accessibilityLabel={`Set ${j + 1} done`} style={[st.tick, r.done && st.ticked]}>
                  <Text style={{ color: r.done ? '#fff' : C.mut, fontFamily: F.bold }}>✓</Text>
                </Pressable>
              </Row>
            ))}
          </Card>
        ))}
      </ScrollView>
      <View style={st.bar}>
        {rest > 0 ? (
          <Pressable onPress={() => setRest(0)} style={{ flex: 1 }}><T style={{ color: '#fff' }} bold>Rest {Math.floor(rest / 60)}:{String(rest % 60).padStart(2, '0')}</T><T small style={{ color: '#c9ccd4' }}>Tap to skip</T></Pressable>
        ) : <T style={{ color: '#c9ccd4', flex: 1 }} small>Tick each set as you finish it.</T>}
        <Button label="Finish" onPress={done} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  col: { flex: 1, flexBasis: 0, fontFamily: F.semi, fontSize: 12, color: C.mut },
  setNo: { width: 34, fontFamily: F.semi, color: C.mut },
  input: { flex: 1, flexBasis: 0, minWidth: 0, width: 0, borderWidth: 1, borderColor: C.line, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontFamily: F.medium, fontSize: 16, color: C.ink, backgroundColor: '#fff' },
  tick: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  ticked: { backgroundColor: C.good, borderColor: C.good },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.side, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 28 },
});
