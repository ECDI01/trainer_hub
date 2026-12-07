import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { Empty, ErrorBox, Field, Loading, Pill, Row, T } from '@/components/ui';
import { useQuery } from '@/lib/data';
import { C } from '@/lib/theme';

export type Gym = { id: number; name: string; address: string; suburb: string; state: string; postcode: string; phone: string; website: string; amenities: string[]; description: string; hours: string; offer: string; featured: boolean; verified: boolean; members: number; trainers: number; mine: boolean; my_claim: { status: string } | null; claimable: boolean };

export function GymsTab() {
  const [q, setQ] = useState('');
  const list = useQuery(a => a.gyms(q), [q]);
  return (
    <>
      <Field label="Search gyms" value={q} onChangeText={setQ} placeholder="Name, suburb or postcode" />
      {list.loading && !list.data ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : !list.data?.gyms?.length ? <Empty>No gyms match.</Empty> : list.data.gyms.map((g: Gym) => (
        <Pressable key={g.id} onPress={() => router.push({ pathname: '/gym/[id]', params: { id: g.id } })} accessibilityRole="button"
          style={({ pressed }) => [{ padding: 14, borderRadius: 14, borderWidth: 1, borderColor: g.featured && g.verified ? C.hot : C.line, backgroundColor: pressed ? C.soft : C.card, gap: 4 }]}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T bold style={{ flex: 1 }}>{g.name}</T>
            {g.featured && g.verified ? <Pill tone="hot">Featured</Pill> : g.verified ? <Pill tone="ok">Verified</Pill> : null}
          </Row>
          <T small mut>{g.suburb} {g.state} {g.postcode} · {g.members} member{g.members === 1 ? '' : 's'} · {g.trainers} trainer{g.trainers === 1 ? '' : 's'}</T>
          {g.offer && g.verified ? <T small>🎁 {g.offer}</T> : null}
        </Pressable>
      ))}
    </>
  );
}
