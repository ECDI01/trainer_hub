import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar } from '@/screens/coach/chats';
import { Button, Card, Empty, ErrorBox, Field, H3, Loading, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { fmtDay } from '@/lib/dates';
import { C } from '@/lib/theme';

type Client = { id: number; name: string; email: string; status: string; last_workout: string | null; trend: number | null; rate: number | null; sessions_4w: number };

export function ClientsTab() {
  const { me, act } = useData();
  const q = useQuery(a => a.clients());
  const [add, setAdd] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  if (q.loading && !q.data) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  return (
    <>
      {me?.invite_code ? <Card><T small>Your invite code: <T small bold>{me.invite_code}</T></T><T small mut>Clients enter it in the app under Profile to join you.</T></Card> : null}
      {add ? (
        <Card accent={C.hot}>
          <H3>Add a client</H3>
          <Field label="Name" value={name} onChangeText={setName} />
          <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
          <Row>
            <Button label="Add" disabled={!email.includes('@')} onPress={() => act(a => a.addClient(email, name), 'Client added').then(r => { if (r !== undefined) { setAdd(false); setEmail(''); setName(''); } })} />
            <Button kind="ghost" label="Cancel" onPress={() => setAdd(false)} />
          </Row>
        </Card>
      ) : <Button label="+ Add a client" onPress={() => setAdd(true)} />}
      {!q.data?.length ? <Empty>No clients yet. Share your invite code or add one above.</Empty> : q.data.map((c: Client) => (
        <Pressable key={c.id} onPress={() => router.push({ pathname: '/client/[id]', params: { id: c.id, name: c.name } })} accessibilityRole="button"
          style={({ pressed }) => [{ padding: 12, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: pressed ? C.soft : C.card }]}>
          <Row>
            <Avatar name={c.name} />
            <View style={{ flex: 1 }}>
              <T bold>{c.name}</T>
              <T small mut>{c.sessions_4w} workouts in 4 weeks · last {c.last_workout ? fmtDay(c.last_workout.slice(0, 10)) : 'never'}</T>
              {c.trend ? <T small mut>{Math.round(c.trend * 10) / 10} kg{c.rate != null ? ` · ${c.rate > 0 ? '+' : ''}${c.rate} kg a week` : ''}</T> : null}
            </View>
            <T mut>›</T>
          </Row>
        </Pressable>
      ))}
    </>
  );
}
