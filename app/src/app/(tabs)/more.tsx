import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable } from 'react-native';

import { Avatar } from '@/screens/coach/chats';
import { Button, Card, Chip, Field, H2, H3, Pill, Row, Screen, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { C } from '@/lib/theme';

const ROLE: Record<string, string> = { admin: 'Site admin', trainer: 'Personal trainer', client: 'Client with a trainer', solo: 'Solo member' };

export default function More() {
  const { me, users, switchUser, reset, act } = useData();
  const [bio, setBio] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const devices = useQuery(a => (me?.modules.wearables && (me.role === 'client' || me.role === 'solo') ? a.activity(me.id, 7) : Promise.resolve(null)));
  if (!me) return null;
  const member = me.role === 'client' || me.role === 'solo';
  const hc = (devices.data?.devices ?? []).find((d: { source: string }) => d.source === 'health_connect');
  return (
    <Screen title={member ? 'Profile' : 'More'} sub={`${me.name} · ${ROLE[me.role]}`}>
      <Card>
        <Row>
          <Avatar name={me.name} size={56} />
          <Pressable style={{ flex: 1 }} onPress={() => router.push({ pathname: '/person/[id]', params: { id: me.id } })}><T bold>{me.name}</T><T small style={{ color: C.hot }}>See my public profile ›</T></Pressable>
        </Row>
        <Field label="About me" value={bio ?? me.bio ?? ''} onChangeText={setBio} multiline />
        {bio != null ? <Button small label="Save" onPress={() => act(async a => { const p = await a.profile(me.id); return a.saveMyProfile({ bio, gym: p.gym?.name ?? '' }); }, 'Saved').then(() => setBio(null))} /> : null}
        {member && me.modules.food_logging ? (
          <Row style={{ flexWrap: 'wrap' }}>
            <T small bold>Energy in</T>
            <Chip radio label="kJ" on={me.energy_unit !== 'kcal'} onPress={() => act(a => a.updateMe({ energy_unit: 'kj' }))} />
            <Chip radio label="Calories" on={me.energy_unit === 'kcal'} onPress={() => act(a => a.updateMe({ energy_unit: 'kcal' }))} />
          </Row>
        ) : null}
      </Card>

      {member ? (
        <Card>
          <H3>Trainer</H3>
          {me.trainers?.length ? <T>Coached by {me.trainers.map((t: { name: string }) => t.name).join(', ')}</T> : <T small mut>No trainer yet. Got a code from your trainer? Enter it here.</T>}
          <Row style={{ alignItems: 'flex-end' }}>
            <Field label="Trainer code" value={code} onChangeText={setCode} autoCapitalize="characters" placeholder="SAM102" />
            <Button small label="Join" disabled={!code.trim()} onPress={() => act(a => a.joinTrainer(code), 'You joined your trainer').then(r => r !== undefined && setCode(''))} />
          </Row>
        </Card>
      ) : null}

      {me.role === 'solo' ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}><H3>Membership</H3>{me.subscription?.status === 'active' ? <Pill tone="ok">Premium</Pill> : <Pill>Free</Pill>}</Row>
          {me.subscription?.status === 'active' ? <T small>Premium is on. Thanks for your support!</T> : (
            <>
              <T small>Premium unlocks the AI planner. A${me.subscription?.price ?? '39.99'} a year.</T>
              <Button label="Upgrade (test, no charge)" onPress={() => act(a => a.upgradeSolo(), 'Premium is on')} />
              <T small mut>In the store version this goes through Google Play.</T>
            </>
          )}
        </Card>
      ) : null}

      {member && me.modules.wearables ? (
        <Card>
          <H3>Health Connect</H3>
          <T small mut>Steps, sleep and resting heart rate from your watch or phone.</T>
          {hc ? (
            <Row style={{ justifyContent: 'space-between' }}><T small>Connected · last sync {hc.last_sync}</T><Button small kind="ghost" label="Disconnect" onPress={() => act(a => a.disconnectDevice('health_connect'), 'Disconnected')} /></Row>
          ) : <Button small label="Connect (demo data)" onPress={() => act(a => a.connectDevice('health_connect'), 'Connected')} />}
        </Card>
      ) : null}

      {me.role === 'trainer' && me.invite_code ? <Card><H3>Invite code</H3><T>{me.invite_code}</T><T small mut>Clients enter this under Profile to join you.</T></Card> : null}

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
