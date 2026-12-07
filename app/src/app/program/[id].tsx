import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView } from 'react-native';

import { Button, Card, DateStep, H2, H3, Loading, Pill, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { fmtDay, today } from '@/lib/dates';
import type { Program } from '@/lib/types';
import { priceLabel } from '@/screens/train/programs';

export default function ProgramScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { act, api } = useData();
  const [start, setStart] = useState(today());
  const q = useQuery(async a => ((await a.programs()) as Program[]).find(p => p.id === +id) || null, [id]);
  if (q.data === undefined) return <Loading />;
  const p = q.data;
  if (!p) return <T>Program not found.</T>;
  const buy = () => {
    if (!+p.price) return act(api.buyProgram(p.id), 'Added to your programs. Pick a start date to put it on your calendar.');
    Alert.alert(`Buy ${p.title}?`, `${priceLabel(p)}, one-off. Test version: nothing is charged.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Buy', onPress: () => act(api.buyProgram(p.id), 'Bought. Pick a start date to put it on your calendar.') },
    ]);
  };
  const days = p.plan || [];
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
      <Stack.Screen options={{ title: p.title }} />
      <T mut>by {p.trainer_name} · {p.weeks} weeks{p.increment_kg ? ` · weights go up ${p.increment_kg} kg a week` : ''}</T>
      <Card>
        <H3>About</H3>
        <T>{p.description}</T>
      </Card>
      {p.owned ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}><H3>Put it on your calendar</H3><Pill tone="ok">Owned</Pill></Row>
          <DateStep label="Start date" value={start} onChange={setStart} />
          <Row style={{ justifyContent: 'flex-end' }}>
            <Button label="Add to calendar" onPress={async () => { const r = await act(api.schedule(p.id, start), `On your calendar from ${fmtDay(start)}`); if (r !== undefined) router.back(); }} />
          </Row>
        </Card>
      ) : (
        <Row style={{ justifyContent: 'flex-end' }}><Button label={+p.price ? `Buy for ${priceLabel(p)}` : 'Get it free'} onPress={buy} /></Row>
      )}
      <H2>The plan</H2>
      <T small mut>{days.length} days{days.length < p.weeks * 7 ? ', repeating' : ''} over {p.weeks} weeks from the day you choose.</T>
      <Card>
        {days.map((d, i) => (
          <Row key={i} style={{ justifyContent: 'space-between' }}>
            <T small mut>Day {i + 1}</T>
            <T small style={{ flex: 1, textAlign: 'right' }}>{d.rest ? 'Rest' : d.title}</T>
          </Row>
        ))}
      </Card>
    </ScrollView>
  );
}
