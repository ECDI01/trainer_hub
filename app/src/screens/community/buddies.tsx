import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Avatar } from '@/screens/coach/chats';
import { openProfile } from '@/screens/community/feed';
import { Button, Card, Chip, Empty, ErrorBox, Field, H2, H3, Loading, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { fmtDay } from '@/lib/dates';

type Bud = { id: number; name: string; gym: string | null; level: number; level_name: string; week_workouts: number; last: string | null; pbs: { name: string; e1rm: number }[] | null; request_id?: number };
type Person = { id: number; name: string; gym: string | null; relation: 'buddy' | 'sent' | 'incoming' | null };

export function BuddiesTab() {
  const { act } = useData();
  const q = useQuery(a => a.buddies());
  const [find, setFind] = useState('');
  const found = useQuery(a => (find.trim().length >= 2 ? a.findPeople(find.trim()) : Promise.resolve([])), [find]);
  const [gym, setGym] = useState<string | null>(null);
  if (q.loading && !q.data) return <Loading />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'No data'} />;
  const pr = q.data.profile;
  const row = (b: Bud, right: React.ReactNode) => (
    <Row key={b.id}>
      <Pressable onPress={() => openProfile(b.id)}><Avatar name={b.name} size={36} /></Pressable>
      <Pressable onPress={() => openProfile(b.id)} style={{ flex: 1 }}>
        <T bold>{b.name}</T>
        <T small mut>{b.gym ?? 'No gym set'} · Level {b.level} {b.level_name}{b.last ? ` · last trained ${fmtDay(b.last.slice(0, 10))}` : ''}</T>
      </Pressable>
      {right}
    </Row>
  );
  return (
    <>
      {q.data.incoming.length ? (
        <Card accent="#ff5a1f">
          <H3>Buddy requests</H3>
          {q.data.incoming.map((b: Bud) => row(b, <View style={{ gap: 4 }}><Button small label="Accept" onPress={() => act(a => a.buddyRespond(b.request_id, true), `You and ${b.name} are now buddies`)} /><Button small kind="ghost" label="Decline" onPress={() => act(a => a.buddyRespond(b.request_id, false))} /></View>))}
        </Card>
      ) : null}
      <Card>
        <H3>Find people</H3>
        <Field label="Name or gym" value={find} onChangeText={setFind} placeholder="Search" autoCorrect={false} />
        {(found.data ?? []).map((p: Person) => (
          <Row key={p.id}>
            <Pressable onPress={() => openProfile(p.id)} style={{ flex: 1 }}><T bold>{p.name}</T><T small mut>{p.gym ?? ''}</T></Pressable>
            {p.relation === 'buddy' ? <T small mut>Buddy</T> : p.relation === 'sent' ? <T small mut>Requested</T> : p.relation === 'incoming' ? <T small mut>Wants to add you</T> : <Button small kind="ghost" label="Add buddy" onPress={() => act(a => a.buddyRequest(p.id), 'Request sent')} />}
          </Row>
        ))}
      </Card>
      <H2>Your buddies</H2>
      {!q.data.buddies.length ? <Empty>No buddies yet. Search for friends above and send a request.</Empty> : (
        <Card>
          {q.data.buddies.map((b: Bud) => row(b, <Pressable hitSlop={8} accessibilityLabel={`Remove ${b.name}`} onPress={() => Alert.alert(`Remove ${b.name}?`, 'You can add each other again later.', [{ text: 'Keep', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => act(a => a.removeBuddy(b.id), 'Removed') }])}><T mut>✕</T></Pressable>))}
        </Card>
      )}
      {q.data.outgoing.length ? <T small mut>Waiting on: {q.data.outgoing.map((b: Bud) => b.name).join(', ')}</T> : null}
      <Card>
        <H3>Your buddy profile</H3>
        <Field label="Your gym" value={gym ?? pr.gym ?? ''} onChangeText={setGym} placeholder="Where you train" />
        <Row style={{ flexWrap: 'wrap' }}>
          <Chip label="Findable by others" on={pr.public} onPress={() => act(a => a.saveProfile({ ...pr, public: !pr.public }))} />
          <Chip label="Show my PBs" on={pr.show_pbs} onPress={() => act(a => a.saveProfile({ ...pr, show_pbs: !pr.show_pbs }))} />
          <Chip label="On leaderboards" on={pr.leaderboards} onPress={() => act(a => a.saveProfile({ ...pr, leaderboards: !pr.leaderboards }))} />
        </Row>
        {gym != null && gym !== pr.gym ? <Button small label="Save gym" onPress={() => act(a => a.saveProfile({ ...pr, gym }), 'Saved').then(() => setGym(null))} /> : null}
      </Card>
    </>
  );
}
