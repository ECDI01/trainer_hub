import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView } from 'react-native';

import { Button, Card, ErrorBox, Field, H2, H3, Loading, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { C } from '@/lib/theme';
import { ChallengeCard, type Challenge } from '@/screens/community/challenges';
import { openProfile } from '@/screens/community/feed';
import type { Gym } from '@/screens/community/gyms';

export default function GymDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, act } = useData();
  const q = useQuery(a => a.gym(+id), [id]);
  const [claim, setClaim] = useState(false);
  const [f, setF] = useState({ name: me?.name ?? '', role: '', phone: '', message: '' });
  if (q.loading && !q.data) return <Loading />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'Not found'} />;
  const g = q.data as Gym & { price: number; member_list: { id: number; name: string }[]; trainer_list: { id: number; name: string }[]; challenges: Challenge[] };
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }}>
      <Stack.Screen options={{ title: g.name }} />
      <Card>
        <T small mut>{g.address}, {g.suburb} {g.state} {g.postcode}</T>
        {g.description ? <T>{g.description}</T> : null}
        {g.hours ? <T small><T small bold>Hours</T> {g.hours}</T> : null}
        {g.amenities?.length ? <T small mut>{g.amenities.join(' · ')}</T> : null}
        <Row style={{ flexWrap: 'wrap' }}>
          {g.phone ? <Button small kind="ghost" label={`Call ${g.phone}`} onPress={() => Linking.openURL(`tel:${g.phone.replace(/\s/g, '')}`)} /> : null}
          {g.website ? <Button small kind="ghost" label="Website" onPress={() => Linking.openURL(g.website)} /> : null}
        </Row>
      </Card>
      {g.offer && g.verified ? <Card accent={C.hot}><H3>Member offer</H3><T>{g.offer}</T></Card> : null}
      {g.challenges?.length ? <><H2>Gym challenges</H2>{g.challenges.map(c => <ChallengeCard key={c.id} c={c} />)}</> : null}
      {g.trainer_list?.length ? (
        <Card><H3>Trainers here</H3>{g.trainer_list.map(t => <Pressable key={t.id} onPress={() => openProfile(t.id)}><T style={{ color: C.hot }}>{t.name}</T></Pressable>)}</Card>
      ) : null}
      {g.member_list?.length ? (
        <Card><H3>Members on Trainer Hub</H3><T small>{g.member_list.map(m => m.name).join(', ')}</T></Card>
      ) : null}
      {g.claimable && !g.my_claim ? (
        claim ? (
          <Card>
            <H3>Claim this gym</H3>
            <T small mut>For owners and managers. An admin checks your claim, then the listing is A${g.price} a year.</T>
            <Field label="Your name" value={f.name} onChangeText={v => setF({ ...f, name: v })} />
            <Field label="Your role at the gym" value={f.role} onChangeText={v => setF({ ...f, role: v })} placeholder="Owner, manager…" />
            <Field label="Phone" value={f.phone} onChangeText={v => setF({ ...f, phone: v })} keyboardType="phone-pad" />
            <Field label="Message (optional)" value={f.message} onChangeText={v => setF({ ...f, message: v })} multiline />
            <Row><Button label="Send claim" onPress={() => act(a => a.claimGym(g.id, f), 'Claim sent. An admin will check it.').then(r => r !== undefined && setClaim(false))} /><Button kind="ghost" label="Cancel" onPress={() => setClaim(false)} /></Row>
          </Card>
        ) : <Button kind="ghost" label="Own or run this gym? Claim it" onPress={() => setClaim(true)} />
      ) : g.my_claim ? <T small mut>Your claim is {g.my_claim.status}.</T> : null}
    </ScrollView>
  );
}
