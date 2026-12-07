import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Card, Empty, H2, H3, Loading, Pill, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import type { Program } from '@/lib/types';

export const priceLabel = (p: Program) => (+p.price ? `A$${(+p.price).toFixed(2).replace(/\.00$/, '')}` : 'Free');

export function ProgramCard({ p }: { p: Program }) {
  return (
    <Pressable onPress={() => router.push({ pathname: '/program/[id]', params: { id: String(p.id) } })} accessibilityRole="button">
      <Card>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <H3>{p.title}</H3>
            <T small mut>by {p.trainer_name} · {p.weeks} weeks · {p.workout_titles.length} workouts</T>
          </View>
          {p.owned ? <Pill tone="ok">Owned</Pill> : <Pill tone={+p.price ? 'hot' : 'ok'}>{priceLabel(p)}</Pill>}
        </Row>
        <T small numberOfLines={2}>{p.description}</T>
      </Card>
    </Pressable>
  );
}

export function ProgramsTab() {
  const { me } = useData();
  const q = useQuery(async a => (await a.programs()) as Program[]);
  if (!q.data) return <Loading />;
  const owned = q.data.filter(p => p.owned), rest = q.data.filter(p => !p.owned);
  return (
    <>
      <T mut small>Ready-made training plans from our coaches. Buy once, keep it forever, and put it on your calendar.</T>
      {owned.length ? <><H2>Yours</H2>{owned.map(p => <ProgramCard key={p.id} p={p} />)}</> : null}
      <H2>Browse</H2>
      {rest.length ? rest.map(p => <ProgramCard key={p.id} p={p} />) : <Empty>No programs for sale yet.</Empty>}
      {me!.role !== 'trainer' ? <T small mut>Paid programs will be bought through Google Play once the app is in the store. In this test version nothing is charged.</T> : null}
    </>
  );
}
