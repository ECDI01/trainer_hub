import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { Avatar } from '@/screens/coach/chats';
import { Button, Card, ErrorBox, H2, H3, Loading, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { fmtDay } from '@/lib/dates';
import { C } from '@/lib/theme';

type Prof = {
  id: number; name: string; role: string; mine: boolean; relation: string | null; limited: boolean; bio: string; joined: string;
  gym: { name: string; id: number | null; verified: boolean } | null; trainers: { id: number; name: string }[];
  streaks: { level: number; level_name: string; points: number; week_streak: number; best_week_streak: number; badges: number } | null;
  challenges: { id: number; title: string; status: string; rank: number; of: number; end: string }[];
  saved_recipes: { id: number; title: string }[]; pbs: { exercise_id: number; name: string; e1rm: number; top_weight: number }[];
};
const ROLE: Record<string, string> = { trainer: 'Personal trainer', client: 'Member', solo: 'Member', admin: 'Admin' };

export default function Person() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, act } = useData();
  const q = useQuery(a => a.profile(+id), [id]);
  if (q.loading && !q.data) return <Loading />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'Not found'} />;
  const p = q.data as Prof;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }}>
      <Stack.Screen options={{ title: p.name }} />
      <Card>
        <Row>
          <Avatar name={p.name} size={64} />
          <View style={{ flex: 1 }}>
            <H3>{p.name}</H3>
            <T small mut>{ROLE[p.role] ?? p.role} · joined {fmtDay(p.joined)}</T>
            {p.gym ? <Pressable disabled={!p.gym.id} onPress={() => router.push({ pathname: '/gym/[id]', params: { id: p.gym!.id! } })}><T small style={{ color: p.gym.id ? C.hot : C.ink }}>🏋️ {p.gym.name}</T></Pressable> : null}
          </View>
        </Row>
        {p.bio ? <T>{p.bio}</T> : null}
        {p.trainers?.length ? <T small mut>Coached by {p.trainers.map(t => t.name).join(', ')}</T> : null}
        {!p.mine && me?.modules.gym_buddies && p.role !== 'admin' ? (
          <Row>
            {p.relation === 'buddy' ? <T small mut>You&apos;re buddies</T> : p.relation === 'sent' ? <T small mut>Request sent</T> : <Button small label="Add buddy" onPress={() => act(a => a.buddyRequest(p.id), 'Request sent')} />}
            {p.role === 'trainer' ? <Button small kind="ghost" label="Trainer page" onPress={() => router.push({ pathname: '/trainer/[id]', params: { id: p.id } })} /> : null}
            <Button small kind="plain" label="Block" onPress={() => Alert.alert(`Block ${p.name}?`, 'They will not see you or contact you.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Block', style: 'destructive', onPress: async () => { await act(a => a.blockUser(p.id), 'Blocked'); router.back(); } }])} />
          </Row>
        ) : null}
      </Card>
      {p.limited ? <T small mut>{p.name} keeps their profile private.</T> : null}
      {p.streaks ? (
        <Row style={{ gap: 8 }}>
          <Card style={{ flex: 1 }}><T small mut>Level</T><H3>{p.streaks.level} {p.streaks.level_name}</H3></Card>
          <Card style={{ flex: 1 }}><T small mut>Week streak</T><H3>🔥 {p.streaks.week_streak}</H3></Card>
          <Card style={{ flex: 1 }}><T small mut>Badges</T><H3>🏅 {p.streaks.badges}</H3></Card>
        </Row>
      ) : null}
      {p.pbs?.length ? (
        <><H2>Personal bests</H2><Card>{p.pbs.map(b => <Row key={b.exercise_id} style={{ justifyContent: 'space-between' }}><T small style={{ flex: 1 }}>{b.name}</T><T small bold>{b.top_weight} kg · 1RM {b.e1rm}</T></Row>)}</Card></>
      ) : null}
      {p.challenges?.length ? (
        <><H2>Challenges</H2><Card>{p.challenges.map(c => (
          <Pressable key={c.id} onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: c.id } })}>
            <Row style={{ justifyContent: 'space-between' }}><T small style={{ flex: 1, color: C.hot }}>{c.title}</T><T small mut>#{c.rank} of {c.of}{c.status === 'ended' ? ' · ended' : ''}</T></Row>
          </Pressable>
        ))}</Card></>
      ) : null}
      {p.saved_recipes?.length ? (
        <><H2>Saved recipes</H2><Card>{p.saved_recipes.map(r => <Pressable key={r.id} onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: r.id } })}><T small style={{ color: C.hot }}>{r.title}</T></Pressable>)}</Card></>
      ) : null}
    </ScrollView>
  );
}
