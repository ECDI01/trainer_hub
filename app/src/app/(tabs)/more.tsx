import Constants from 'expo-constants';
import { Alert, Pressable } from 'react-native';

import { Button, Card, H2, H3, Pill, Row, Screen, T } from '@/components/ui';
import { useData } from '@/lib/data';
import { C } from '@/lib/theme';

const ROLE: Record<string, string> = { admin: 'Site admin', trainer: 'Personal trainer', client: 'Client with a trainer', solo: 'Solo member' };

export default function More() {
  const { me, users, switchUser, reset } = useData();
  if (!me) return null;
  return (
    <Screen title={me.name} sub={ROLE[me.role]}>
      <H2>Demo mode</H2>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}><H3>Viewing as</H3><Pill tone="hot">Demo data</Pill></Row>
        <T small mut>The app runs on demo data kept on your phone, so it works without the website. Switch people to see each view.</T>
        {users.map(u => (
          <Pressable key={u.id} onPress={() => switchUser(u.id)} accessibilityRole="radio" accessibilityState={{ selected: u.id === me.id }}
            style={{ padding: 12, borderRadius: 10, borderWidth: 1, borderColor: u.id === me.id ? C.hot : C.line, backgroundColor: u.id === me.id ? C.hotBg : C.card }}>
            <T bold>{u.name}</T>
            <T small mut>{ROLE[u.role] ?? u.role}</T>
          </Pressable>
        ))}
        <Row style={{ justifyContent: 'flex-end' }}>
          <Button kind="ghost" small label="Reset demo" onPress={() => Alert.alert('Reset the demo?', 'All demo data goes back to the start.', [{ text: 'Keep', style: 'cancel' }, { text: 'Reset', style: 'destructive', onPress: reset }])} />
        </Row>
      </Card>
      <T small mut style={{ textAlign: 'center' }}>Trainer Hub {Constants.expoConfig?.version ?? ''} · demo mode</T>
    </Screen>
  );
}
