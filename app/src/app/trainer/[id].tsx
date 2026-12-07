import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { Button, Card, ErrorBox, Field, H2, H3, Loading, Pill, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import type { TrainerCard } from '@/screens/community/trainers';
import { ProgramCard } from '@/screens/train/programs';
import type { Program } from '@/lib/types';

export default function TrainerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, act } = useData();
  const q = useQuery(a => a.trainer(+id), [id]);
  const [msg, setMsg] = useState('');
  if (q.loading && !q.data) return <Loading />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'Not found'} />;
  const t = q.data as TrainerCard;
  const member = me?.role === 'client' || me?.role === 'solo';
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: t.name }} />
      <Card>
        <H3>{t.headline}</H3>
        <T small mut>{t.location}{t.online ? ' · online coaching too' : ''} · {t.clients} client{t.clients === 1 ? '' : 's'}</T>
        <Row style={{ flexWrap: 'wrap' }}>{t.specialties.map(s => <Pill key={s}>{s}</Pill>)}</Row>
        {t.bio ? <T>{t.bio}</T> : null}
        {t.price_note ? <T small bold>{t.price_note}</T> : null}
        <Button small kind="ghost" label="See profile" onPress={() => router.push({ pathname: '/person/[id]', params: { id: t.id } })} />
      </Card>
      {member ? (
        t.coached ? <Card><T>{t.name} is your coach. Message them from the Coach tab.</T></Card>
          : t.requested ? <Card><T>You asked {t.name} for coaching. They&apos;ll reply soon.</T></Card>
            : (
              <Card>
                <H3>Ask about coaching</H3>
                <Field label="About you and your goals" value={msg} onChangeText={setMsg} multiline placeholder="e.g. I want to get stronger and train 3 days a week." />
                <Button label="Send request" disabled={!msg.trim()} onPress={() => act(a => a.requestCoaching(t.id, msg), `Sent to ${t.name}`)} />
              </Card>
            )
      ) : null}
      {t.programs?.length ? <><H2>Programs</H2>{(t.programs as unknown as Program[]).map(p => <ProgramCard key={p.id} p={p} />)}</> : null}
    </ScrollView>
  );
}
