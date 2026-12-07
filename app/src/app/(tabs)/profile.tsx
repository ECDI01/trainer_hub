import Constants from 'expo-constants';
import { Alert, Pressable } from 'react-native';

import { Button, Card, H2, H3, Pill, Row, Screen, T } from '@/components/ui';
import { USERS } from '@/lib/demo';
import { fmtDay } from '@/lib/dates';
import { useStore } from '@/lib/store';
import { C } from '@/lib/theme';

export default function Profile() {
  const { user, data, switchUser, reset } = useStore();
  const recent = [...data.sessions].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5);
  return (
    <Screen title={user.name} sub={user.role === 'client' ? `Client of ${user.trainer?.name}` : 'Solo member'}>
      <Card>
        <H3>Recent workouts</H3>
        {recent.length ? recent.map(r => (
          <Row key={r.key} style={{ justifyContent: 'space-between' }}>
            <T small style={{ flex: 1 }}>{fmtDay(r.date)} · {r.title}</T>
            <T small mut>{r.sets.length} sets · {Math.round(r.volume).toLocaleString('en-AU')} kg</T>
          </Row>
        )) : <T small mut>Nothing logged yet.</T>}
      </Card>

      <H2>Demo mode</H2>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}><H3>Viewing as</H3><Pill tone="hot">Demo data</Pill></Row>
        <T small mut>This app runs on demo data stored on your phone, so it needs no website yet. Switch people to see the client and solo views.</T>
        {USERS.map(u => (
          <Pressable key={u.id} onPress={() => switchUser(u.id)} accessibilityRole="radio" accessibilityState={{ selected: u.id === user.id }}
            style={{ padding: 12, borderRadius: 10, borderWidth: 1, borderColor: u.id === user.id ? C.hot : C.line, backgroundColor: u.id === user.id ? C.hotBg : C.card }}>
            <T bold>{u.name}</T>
            <T small mut>{u.role === 'client' ? `Client with a trainer (${u.trainer?.name})` : 'Solo member, no trainer'}</T>
          </Pressable>
        ))}
        <Row style={{ justifyContent: 'flex-end' }}>
          <Button kind="ghost" small label="Reset demo" onPress={() => Alert.alert('Reset the demo?', 'Bookings and logged workouts go back to the start.', [{ text: 'Keep', style: 'cancel' }, { text: 'Reset', style: 'destructive', onPress: reset }])} />
        </Row>
      </Card>
      <T small mut style={{ textAlign: 'center' }}>Trainer Hub {Constants.expoConfig?.version ?? ''} · demo mode</T>
    </Screen>
  );
}
