import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Button, Card, Empty, ErrorBox, Field, H3, Loading, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { parse } from '@/lib/dates';
import { C } from '@/lib/theme';

type Habit = { id: number; title: string; by: number; by_name: string; streak: number; best: number; done_today: boolean; week: boolean[]; rate_30: number };

export function HabitsTab() {
  const { me, act } = useData();
  const q = useQuery(a => a.habits(me!.id));
  const [title, setTitle] = useState('');
  if (q.loading && !q.data) return <Loading />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'No data'} />;
  const days: string[] = q.data.days;
  const habits: Habit[] = q.data.habits;
  return (
    <>
      <T small mut>Tap a day to tick it off. You can fix the last 7 days.</T>
      {!habits.length && <Empty>No habits yet. Add one below, like drinking 2 L of water.</Empty>}
      {habits.map(h => (
        <Card key={h.id} accent={h.done_today ? C.good : undefined}>
          <Row style={{ justifyContent: 'space-between' }}>
            <H3 style={{ flex: 1 }}>{h.title}</H3>
            <T small>🔥 {h.streak}</T>
          </Row>
          <T small mut>{h.by !== me!.id ? `Set by ${h.by_name} · ` : ''}best streak {h.best} · {h.rate_30}% this month</T>
          <Row style={{ justifyContent: 'space-between' }}>
            {days.map((d, i) => (
              <Pressable key={d} onPress={() => act(api => api.toggleHabit(h.id, d))} accessibilityRole="checkbox" accessibilityState={{ checked: h.week[i] }} accessibilityLabel={`${h.title} on ${d}`}
                style={{ alignItems: 'center', gap: 4, flex: 1 }}>
                <T small mut>{parse(d).toLocaleDateString('en-AU', { weekday: 'narrow' })}</T>
                <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: h.week[i] ? C.good : C.soft }}>
                  <T small style={{ color: h.week[i] ? '#fff' : C.mut }}>{h.week[i] ? '✓' : parse(d).getDate()}</T>
                </View>
              </Pressable>
            ))}
          </Row>
          {h.by === me!.id ? (
            <Row style={{ justifyContent: 'flex-end' }}>
              <Button small kind="plain" label="Archive" onPress={() => Alert.alert('Archive this habit?', h.title, [{ text: 'Keep', style: 'cancel' }, { text: 'Archive', onPress: () => act(api => api.archiveHabit(h.id), 'Archived') }])} />
            </Row>
          ) : null}
        </Card>
      ))}
      <Card>
        <H3>New habit</H3>
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="Habit" value={title} onChangeText={setTitle} placeholder="e.g. 10,000 steps" />
          <Button small label="Add" disabled={!title.trim()} onPress={() => act(api => api.addHabit({ title }), 'Habit added').then(r => r && setTitle(''))} />
        </Row>
      </Card>
    </>
  );
}
